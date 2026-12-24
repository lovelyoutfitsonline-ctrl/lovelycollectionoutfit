const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { optionalCustomerAuth } = require('../middleware/customerAuth');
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
    res.status(500).json({ message: err.message });
  }
});

// Get all orders
router.get('/', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create a new order (with atomic first-to-buy stock reservation)
router.post('/', optionalCustomerAuth, async (req, res) => {
  const payload = { ...req.body };
  if (req.customer) {
    payload.userId = req.customer._id;
    payload.customerUsername = req.customer.username;
    if (!payload.customerId) {
      payload.customerId = req.customer.phone || String(req.customer._id);
    }
  } else if (!payload.customerId) {
    payload.customerId = payload.customerPhone || 'guest';
  }

  let stockResult = null;
  try {
    // Atomically reserve stock BEFORE persisting the order
    stockResult = await reserveStockAtomically(payload.items || []);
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
    if (io) io.emit('new-order', newOrder);
    triggerOrderDriveSync(newOrder);

    // Clear user's saved bag & update Google Drive (<username>/bag/bag-items.json)
    if (req.customer) {
      req.customer.bagItems = [];
      await req.customer.save();
      triggerUserBagItemsDriveSync(req.customer);
      if (io) {
        io.to(String(req.customer._id)).emit('bag-updated', {
          userId: String(req.customer._id),
          bagItems: [],
        });
      }
    }

    res.status(201).json(newOrder);
  } catch (err) {
    if (stockResult && stockResult.ok && stockResult.reserved?.length > 0) {
      await releaseReservedStock(stockResult.reserved);
    }
    res.status(400).json({ message: err.message });
  }
});

// Update order status (Packed, Shipped, etc.)
router.put('/:id/status', async (req, res) => {
  try {
    const { status, trackingLink } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.status = status;
    order.orderStatus = status;
    if (trackingLink) order.trackingLink = trackingLink;
    
    const updatedOrder = await order.save();

    // Create notification for customer
    let notifTitle = '';
    let notifMessage = '';

    if (status === 'Packed') {
      notifTitle = 'Order Packed!';
      notifMessage = `Your order ${order.orderId} has been packed and is ready for dispatch.`;
    } else if (status === 'Shipped') {
      notifTitle = 'Order Shipped!';
      notifMessage = `Your order ${order.orderId} has been shipped. ${trackingLink ? 'Tracking: ' + trackingLink : ''}`;
    }

    if (notifTitle) {
      const notification = new Notification({
        title: notifTitle,
        message: notifMessage,
        type: 'order'
      });
      await notification.save();
      
      // Emit to customer via socket
      const io = req.app.get('io');
      io.emit('notification', notification);
    }

    triggerOrderDriveSync(updatedOrder);
    const io = req.app.get('io');
    if (io) io.emit('public-orders-updated', { orderId: updatedOrder._id });
    res.json(updatedOrder);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Toggle whether an order is visible on the customer website's "Customer Orders" page
router.put('/:id/visibility', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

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
    res.status(400).json({ message: err.message });
  }
});

// Delete an order (seller moderation / cleanup)
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Order not found' });

    triggerOrderDeleteDriveSync(deleted);
    const io = req.app.get('io');
    if (io) io.emit('public-orders-updated', { deletedId: String(deleted._id) });

    res.json({ deleted: true, id: String(deleted._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
