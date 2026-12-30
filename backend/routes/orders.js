const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { requireAdminAuth, isAdminRequest } = require('../middleware/adminAuth');
const { extractBearerToken, verifyAnyJwtToken } = require('../middleware/customerAuth');
const { sanitizeTrackingLink, sendSafeServerError } = require('../middleware/securityMiddleware');
const {
  extractPlaceAndPincode,
  triggerOrderDriveSync,
  triggerOrderDeleteDriveSync,
  triggerUserBagItemsDriveSync,
} = require('../services/driveDataSyncService');
const {
  reserveStockAtomically,
  releaseReservedStock,
  broadcastStockUpdate,
} = require('../services/inventoryService');

const ALLOWED_ADMIN_STATUSES = new Set([
  'PENDING',
  'CONFIRMED',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
]);

// Public customer orders feed (only orders enabled by seller — never exposes phone or house street)
router.get('/public', async (req, res) => {
  try {
    const orders = await Order.find({ showOnPublicFeed: { $ne: false } })
      .sort({ createdAt: -1 })
      .lean();
    const publicOrders = orders.map((order) => {
      const { place, pincode } = extractPlaceAndPincode(order);
      const itemsCount = (order.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
      return {
        _id: order._id,
        orderId: order.orderId,
        customerName: order.customerName || 'Customer',
        total: order.total || 0,
        place,
        pincode,
        itemsCount,
        status: order.orderStatus || order.status || 'Confirmed',
        showOnPublicFeed: order.showOnPublicFeed !== false,
        orderDate: order.orderDate || order.createdAt,
      };
    });
    res.json(publicOrders);
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to load public orders.');
  }
});

// Get all orders (Admin/Seller only — contains customer PII)
router.get('/', requireAdminAuth, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to load orders.');
  }
});

// Create a manual order (Admin/Seller only — customers must order via verified Razorpay payment)
router.post('/', requireAdminAuth, async (req, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  const items = rawItems.map((item) => ({
    productId: item.productId || item._id || item.id,
    name: String(item.name || '').trim().slice(0, 120),
    quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    price: Math.max(0, Number(item.price) || 0),
    size: String(item.size || item.selectedSize || 'M').trim().slice(0, 30),
    image: String(item.image || '').trim(),
  }));

  const payload = {
    orderId: String(req.body.orderId || `ORD-${Date.now()}`).trim(),
    userId:
      req.body.userId && mongoose.Types.ObjectId.isValid(req.body.userId)
        ? req.body.userId
        : null,
    customerUsername: String(req.body.customerUsername || '').trim().slice(0, 40),
    customerId: String(req.body.customerId || req.body.customerPhone || 'manual').trim(),
    customerName: String(req.body.customerName || 'Customer').trim().slice(0, 80),
    customerPhone: String(req.body.customerPhone || '0000000000').trim().slice(0, 20),
    customerAddress: String(req.body.customerAddress || 'Store Pickup').trim().slice(0, 300),
    customerCity: String(req.body.customerCity || '').trim().slice(0, 80),
    customerState: String(req.body.customerState || '').trim().slice(0, 80),
    customerPincode: String(req.body.customerPincode || '').trim().slice(0, 12),
    items,
    subtotal: Math.max(0, Number(req.body.subtotal) || 0),
    savings: Math.max(0, Number(req.body.savings) || 0),
    shipping: Math.max(0, Number(req.body.shipping) || 0),
    total: Math.max(0, Number(req.body.total) || 0),
    paymentStatus: 'PAID',
    orderStatus: 'CONFIRMED',
    deliveryEstimate: req.body.deliveryEstimate
      ? new Date(req.body.deliveryEstimate)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };

  let stockResult = null;
  try {
    stockResult = await reserveStockAtomically(items);
    if (!stockResult.ok) {
      return res.status(409).json({
        message: stockResult.message,
        error: stockResult.message,
        code: 'OUT_OF_STOCK',
        shortages: stockResult.shortages,
      });
    }

    const order = new Order(payload);
    const newOrder = await order.save();

    const io = req.app.get('io');
    broadcastStockUpdate(io, stockResult.updatedProducts);
    if (io) {
      io.to('sellers').emit('new-order', newOrder);
      io.emit('public-orders-updated', { orderId: newOrder.orderId });
    }
    triggerOrderDriveSync(newOrder);

    if (newOrder.userId) {
      const buyer = await User.findById(newOrder.userId);
      if (buyer) {
        buyer.bagItems = [];
        await buyer.save();
        triggerUserBagItemsDriveSync(buyer);
        if (io) {
          io.to(String(buyer._id)).emit('bag-updated', {
            userId: String(buyer._id),
            bagItems: [],
          });
        }
      }
    }

    res.status(201).json(newOrder);
  } catch (err) {
    if (stockResult && stockResult.ok && stockResult.reserved?.length > 0) {
      await releaseReservedStock(stockResult.reserved);
    }
    return res.status(400).json({ message: err.message || 'Unable to create order.' });
  }
});

// Update order status:
// - Admin/Seller can set any valid status + sanitized trackingLink
// - Authenticated Customer can ONLY mark their own 'Shipped' order as 'Delivered'
router.put('/:id/status', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID.' });
    }

    const adminAuthorized = isAdminRequest(req);
    let customerUser = null;

    if (!adminAuthorized) {
      const token = extractBearerToken(req);
      const decoded = verifyAnyJwtToken(token);
      if (decoded && decoded.userId && (!decoded.role || decoded.role === 'customer')) {
        customerUser = await User.findById(decoded.userId);
      }
    }

    if (!adminAuthorized && !customerUser) {
      return res.status(401).json({ message: 'Authentication required to update order status.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const requestedStatus = String(req.body.status || '').trim();

    if (adminAuthorized) {
      if (!ALLOWED_ADMIN_STATUSES.has(requestedStatus)) {
        return res.status(400).json({ message: 'Invalid order status value.' });
      }
      if (req.body.trackingLink !== undefined) {
        const cleanTracking = sanitizeTrackingLink(req.body.trackingLink);
        if (cleanTracking === null) {
          return res.status(400).json({
            message: 'Invalid tracking link. Only http(s) URLs or plain courier text are allowed.',
          });
        }
        order.trackingLink = cleanTracking;
      }
      order.orderStatus = requestedStatus;
    } else {
      // Customer self-confirmation: strictly own order + only Shipped -> Delivered
      const ownsOrder =
        (order.userId && String(order.userId) === String(customerUser._id)) ||
        (!order.userId &&
          order.customerUsername &&
          order.customerUsername.toLowerCase() === customerUser.username.toLowerCase());

      if (!ownsOrder) {
        return res.status(403).json({ message: 'Forbidden: you cannot update another customer\'s order.' });
      }
      if (requestedStatus !== 'Delivered') {
        return res.status(403).json({ message: 'Customers can only confirm delivery of shipped orders.' });
      }
      if (String(order.orderStatus || '').toLowerCase() !== 'shipped') {
        return res.status(400).json({ message: 'Only shipped orders can be confirmed as delivered.' });
      }
      order.orderStatus = 'Delivered';
    }

    const updatedOrder = await order.save();

    // Create notification for customer on Packed/Shipped
    let notifTitle = '';
    let notifMessage = '';
    if (adminAuthorized && requestedStatus === 'Packed') {
      notifTitle = 'Order Packed!';
      notifMessage = `Your order ${order.orderId} has been packed and is ready for dispatch.`;
    } else if (adminAuthorized && requestedStatus === 'Shipped') {
      notifTitle = 'Order Shipped!';
      notifMessage = `Your order ${order.orderId} has been shipped.${order.trackingLink ? ' Tracking: ' + order.trackingLink : ''}`;
    }

    const io = req.app.get('io');
    if (notifTitle) {
      const notification = new Notification({
        title: notifTitle,
        message: notifMessage,
        type: 'order',
      });
      await notification.save();
      if (io) {
        if (order.userId) {
          io.to(String(order.userId)).emit('notification', notification);
        } else {
          io.emit('notification', notification);
        }
      }
    }

    triggerOrderDriveSync(updatedOrder);
    if (io) io.emit('public-orders-updated', { orderId: updatedOrder._id });
    res.json(updatedOrder);
  } catch (err) {
    return sendSafeServerError(res, err, 'Unable to update order status.');
  }
});

// Toggle whether an order is visible on the customer website's "Customer Orders" page (Admin/Seller only)
router.put('/:id/visibility', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const nextVisible =
      req.body.showOnPublicFeed !== undefined
        ? Boolean(req.body.showOnPublicFeed)
        : order.showOnPublicFeed === false;

    order.showOnPublicFeed = nextVisible;
    const updatedOrder = await order.save();

    triggerOrderDriveSync(updatedOrder);
    const io = req.app.get('io');
    if (io) {
      io.emit('public-orders-updated', {
        orderId: String(updatedOrder._id),
        showOnPublicFeed: updatedOrder.showOnPublicFeed,
      });
    }

    res.json(updatedOrder);
  } catch (err) {
    return sendSafeServerError(res, err, 'Unable to update order visibility.');
  }
});

// Delete an order (Admin/Seller moderation only)
router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID.' });
    }
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Order not found.' });

    triggerOrderDeleteDriveSync(deleted);
    const io = req.app.get('io');
    if (io) io.emit('public-orders-updated', { deletedId: String(deleted._id) });

    res.json({ deleted: true, id: String(deleted._id) });
  } catch (err) {
    return sendSafeServerError(res, err, 'Unable to delete order.');
  }
});

module.exports = router;
