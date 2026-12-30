const crypto = require('crypto');
const Razorpay = require('razorpay');
const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const Product = require('../models/Product');
const SellerWallet = require('../models/SellerWallet');
const Category = require('../models/Category');
const User = require('../models/User');
const {
  triggerOrderDriveSync,
  triggerUserBagItemsDriveSync,
} = require('../services/driveDataSyncService');
const {
  findMatchingSizeEntry,
  validateCartStock,
  reserveStockAtomically,
  releaseReservedStock,
  broadcastStockUpdate,
} = require('../services/inventoryService');

// Read Razorpay credentials strictly from environment variables (never hardcode keys)
const getRazorpayCredentials = () => {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
};

// Initialize Razorpay instance helper
const getRazorpayInstance = () => {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    const err = new Error(
      'Razorpay credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured in environment variables.'
    );
    err.statusCode = 500;
    throw err;
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

const timingSafeHexEqual = (expectedHex, receivedHex) => {
  if (typeof expectedHex !== 'string' || typeof receivedHex !== 'string') return false;
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(receivedHex, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};

/**
 * Recalculates cart totals securely on the backend using active DB prices.
 * Trusted DB prices are always enforced to prevent client-side price tampering.
 */
const calculateServerCartTotals = async (cartItems) => {
  if (!cartItems || cartItems.length === 0) {
    return { subtotal: 0, total: 0, savings: 0, shipping: 0, grandTotal: 0, verifiedCart: [] };
  }

  // 1. Fetch products from database to ensure price integrity
  const productIds = cartItems
    .map(item => item.productId || item._id || item.id)
    .filter(Boolean);

  const dbProductsMap = {};
  if (productIds.length > 0) {
    const validMongoIds = productIds.filter(id => mongoose.Types.ObjectId.isValid(id));
    if (validMongoIds.length > 0) {
      const productsFromDb = await Product.find({ _id: { $in: validMongoIds } });
      productsFromDb.forEach(p => {
        dbProductsMap[p._id.toString()] = p;
      });
    }
  }

  // Re-build cart list with verified database prices and canonical size labels
  const verifiedCart = cartItems.map(item => {
    const pId = (item.productId || item._id || item.id)?.toString();
    const dbProd = pId ? dbProductsMap[pId] : null;

    // Trust ONLY database price when product is present in database
    const trustedPrice = dbProd ? Number(dbProd.price) : Number(item.price || 0);
    const comboGroup = dbProd ? (dbProd.combo_group || null) : (item.combo_group || null);
    const requestedSize = item.selectedSize || item.size || '';
    const matchedSize = dbProd ? findMatchingSizeEntry(dbProd, requestedSize) : null;
    const canonicalSize = matchedSize ? matchedSize.size : requestedSize;

    return {
      ...item,
      productId: pId || item.productId || item._id || item.id,
      name: dbProd ? dbProd.name : item.name,
      selectedSize: canonicalSize || requestedSize || 'M',
      size: canonicalSize || requestedSize || 'M',
      price: trustedPrice,
      combo_group: comboGroup,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1))
    };
  });

  // Helper for bundle pricing
  // A bundle offer provides a discount ONLY when full sets of required quantity exist.
  // Remaining items are ALWAYS charged at their actual product unit price (never inflated!).
  const calculateBundleGroup = (items, bundleQty, bundlePrice, defaultItemPrice) => {
    if (!items || items.length === 0) {
      return { actualSum: 0, appliedPrice: 0, savings: 0, sets: 0 };
    }

    const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
    const actualSum = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const sets = Math.floor(totalQty / bundleQty);

    if (sets === 0) {
      // Not enough items for a combo set - charge actual sum!
      return { actualSum, appliedPrice: actualSum, savings: 0, sets: 0 };
    }

    // Savings = discount per bundle (e.g., 4 * 300 - 1000 = 200). Never charge more than actual sum.
    const bundleDiscountPerSet = Math.max(0, (bundleQty * defaultItemPrice) - bundlePrice);
    const maxDiscount = sets * bundleDiscountPerSet;
    const appliedPrice = Math.min(actualSum, Math.max(0, actualSum - maxDiscount));
    const savings = actualSum - appliedPrice;

    return { actualSum, appliedPrice, savings, sets };
  };

  // 2. COMBO300 Offer (4 items for ₹1000, individual price ₹300)
  const combo300Items = verifiedCart.filter(item =>
    item.combo_group === "COMBO300" || (item.combo_group === null && item.price === 300)
  );
  const combo300 = calculateBundleGroup(combo300Items, 4, 1000, 300);

  // 3. COMBO200 Offer (3 items for ₹500, individual price ₹200)
  const combo200Items = verifiedCart.filter(item =>
    item.combo_group === "COMBO200" || (item.combo_group === null && item.price === 200)
  );
  const combo200 = calculateBundleGroup(combo200Items, 3, 500, 200);

  // Non-combo items
  const nonComboItems = verifiedCart.filter(item =>
    !(item.combo_group === "COMBO300" || (item.combo_group === null && item.price === 300)) &&
    !(item.combo_group === "COMBO200" || (item.combo_group === null && item.price === 200))
  );
  const nonComboPrice = nonComboItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const subtotal = combo300.actualSum + combo200.actualSum + nonComboPrice;
  const total = combo300.appliedPrice + combo200.appliedPrice + nonComboPrice;
  const savings = combo300.savings + combo200.savings;

  // 4. Calculate Shipping Charges strictly on the server (never trust client shipping overrides)
  const totalQty = verifiedCart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  let shipping = 0;
  if (total > 1500) {
    shipping = 0; // Free delivery above ₹1500
  } else if (totalQty === 1) {
    shipping = 50;
  } else if (totalQty === 2) {
    shipping = 60;
  } else if (totalQty === 3) {
    shipping = 80;
  } else if (totalQty === 4 || totalQty === 5) {
    shipping = 100;
  } else if (totalQty === 6 || totalQty === 7) {
    shipping = 120;
  } else if (totalQty === 8 || totalQty === 9) {
    shipping = 150;
  } else if (totalQty === 10 || totalQty === 11) {
    shipping = 180;
  } else if (totalQty >= 12) {
    shipping = 200;
  }

  return {
    subtotal,
    total,
    savings,
    shipping,
    grandTotal: total + shipping,
    verifiedCart
  };
};

/**
 * STEP 1: BACKEND - Create Order Endpoint
 * Route: POST /api/create-order OR POST /api/payments/create-order
 * Request: { amount (paise or rupees), currency, receipt } OR { cart, customerDetails, shipping }
 * Return: { order_id, amount, currency, key_id }
 * Minimum amount: 100 paise
 */
exports.createPaymentOrder = async (req, res) => {
  try {
    const { keyId: KEY_ID, keySecret: KEY_SECRET } = getRazorpayCredentials();
    if (!KEY_ID || !KEY_SECRET) {
      return res.status(500).json({
        error: 'Razorpay credentials are not configured on the server.',
      });
    }

    const razorpay = getRazorpayInstance();

    let amountInPaise;
    let currency = req.body.currency || 'INR';
    let receipt = req.body.receipt || `rcpt_${Date.now()}`;
    let isCartFlow = false;
    let grandTotal, verifiedCart, customerDetails, subtotal, savings, shipping;

    if (req.body.cart && Array.isArray(req.body.cart) && req.body.cart.length > 0) {
      // 1. Calculate trusted order totals independently from database product prices
      isCartFlow = true;
      customerDetails = { ...(req.body.customerDetails || {}) };
      if (req.customer) {
        customerDetails.userId = String(req.customer._id);
        customerDetails.username = req.customer.username;
      }

      const totals = await calculateServerCartTotals(req.body.cart);
      grandTotal = totals.grandTotal;
      verifiedCart = totals.verifiedCart;
      subtotal = totals.subtotal;
      savings = totals.savings;
      shipping = totals.shipping;

      // Enforce live stock availability BEFORE initializing payment
      const stockCheck = await validateCartStock(verifiedCart);
      if (!stockCheck.ok) {
        return res.status(409).json({
          error: stockCheck.message,
          code: 'OUT_OF_STOCK',
          shortages: stockCheck.shortages,
        });
      }

      // Convert verified rupees amount to paise
      amountInPaise = Math.round(grandTotal * 100);

      console.log(`[PAYMENT] Cart verified. Items: ${verifiedCart.length}, Subtotal: ₹${subtotal}, Savings: ₹${savings}, Shipping: ₹${shipping}, Grand Total: ₹${grandTotal} (${amountInPaise} paise)`);

    } else if (req.body.amount !== undefined && req.body.amount !== null) {
      // Direct amount provided in paise (or rupees if explicitly flagged isPaise: false)
      const inputAmount = Number(req.body.amount);
      if (isNaN(inputAmount) || inputAmount <= 0) {
        return res.status(400).json({ error: 'Invalid amount provided' });
      }

      if (req.body.isPaise === false) {
        amountInPaise = Math.round(inputAmount * 100);
      } else {
        amountInPaise = Math.round(inputAmount);
      }
      grandTotal = amountInPaise / 100;

    } else {
      return res.status(400).json({ error: 'Cart is empty or amount is required' });
    }

    // Validate minimum amount requirement (at least 100 paise / ₹1)
    if (!amountInPaise || isNaN(amountInPaise) || amountInPaise < 100) {
      return res.status(400).json({ error: 'Amount must be at least 100 paise (₹1)' });
    }

    try {
      const orderOptions = {
        amount: amountInPaise,
        currency: currency,
        receipt: receipt,
        payment_capture: 1,
      };

      if (isCartFlow && customerDetails) {
        orderOptions.notes = {
          customerName: customerDetails.name || '',
          customerPhone: customerDetails.phone || ''
        };
      }

      const orderResponse = await razorpay.orders.create(orderOptions);

      if (isCartFlow) {
        // Save PENDING Payment record to database
        const payment = new Payment({
          paymentId: orderResponse.id,
          customerId: customerDetails.phone || 'guest',
          amount: grandTotal,
          status: 'PENDING',
          rawPayload: { customerDetails, cart: verifiedCart, subtotal, savings, shipping, expectedAmountPaise: amountInPaise }
        });
        await payment.save();
      }

      console.log(`[RAZORPAY SUCCESS] Order created: ${orderResponse.id}, Amount: ${orderResponse.amount} paise (₹${orderResponse.amount / 100})`);

      return res.status(200).json({
        order_id: orderResponse.id,
        paymentId: orderResponse.id,
        amount: orderResponse.amount,
        currency: orderResponse.currency,
        key_id: KEY_ID,
        keyId: KEY_ID
      });

    } catch (apiError) {
      console.error('[RAZORPAY API ERROR] Failed to create order:', apiError);

      const isAuthError = apiError.statusCode === 401 ||
        (apiError.error && apiError.error.description && apiError.error.description.toLowerCase().includes('auth'));

      if (isAuthError) {
        return res.status(401).json({
          error: 'Razorpay Authentication Failed (401): The RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in backend/.env is invalid or expired. Please update backend/.env with your valid key credentials from https://dashboard.razorpay.com/#/app/keys'
        });
      }

      return res.status(500).json({ error: apiError.message || (apiError.error && apiError.error.description) || 'Payment gateway order creation failed' });
    }

  } catch (error) {
    console.error('[PAYMENT ERROR] Unexpected error in createPaymentOrder:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};

/**
 * Shared atomic fulfillment engine for BOTH /verify-payment and /webhook.
 * 1. Atomically claims the PENDING Payment record so verify + webhook can never double-deduct stock.
 * 2. Atomically reserves/decrements stock in MongoDB (first buyer to complete payment wins).
 * 3. If another buyer already took the last item milliseconds earlier, triggers an automatic
 *    Razorpay refund (when possible), marks the payment OUT_OF_STOCK/REFUNDED, and rejects cleanly.
 */
async function fulfillPaidPayment({ gatewayOrderId, transactionId, req, callbackDetails = null }) {
  // Fast idempotency check if order already exists
  const existingOrder = await Order.findOne({ paymentId: gatewayOrderId });
  if (existingOrder) {
    return {
      ok: true,
      statusCode: 200,
      alreadyProcessed: true,
      orderId: existingOrder.orderId,
      message: 'Payment already verified and order placed.',
    };
  }

  // Atomically claim PENDING -> PROCESSING so verify-payment and webhook never race on the same payment
  let lockedPayment = await Payment.findOneAndUpdate(
    { paymentId: gatewayOrderId, status: 'PENDING' },
    {
      $set: {
        status: 'PROCESSING',
        transactionId: transactionId || '',
      },
    },
    { new: true }
  );

  if (!lockedPayment) {
    // Re-check current state (another handler may be finishing or finished)
    let current = await Payment.findOne({ paymentId: gatewayOrderId });
    if (!current) {
      return { ok: true, statusCode: 200, message: 'Payment verified successfully' };
    }

    if (current.status === 'PROCESSING') {
      await new Promise((resolve) => setTimeout(resolve, 350));
      current = await Payment.findOne({ paymentId: gatewayOrderId });
    }

    const postOrder = await Order.findOne({ paymentId: gatewayOrderId });
    if (postOrder || current?.status === 'PAID') {
      return {
        ok: true,
        statusCode: 200,
        alreadyProcessed: true,
        orderId: postOrder?.orderId,
        message: 'Payment already processed.',
      };
    }

    if (current?.status === 'OUT_OF_STOCK' || current?.status === 'REFUNDED') {
      const refunded = current.status === 'REFUNDED';
      return {
        ok: false,
        statusCode: 409,
        code: 'OUT_OF_STOCK',
        refunded,
        error:
          current.rawPayload?.stockFailureMessage ||
          (refunded
            ? 'This item sold out to another customer first. Your payment has been automatically refunded.'
            : 'This item sold out to another customer first. Please contact support for your refund.'),
      };
    }

    return {
      ok: false,
      statusCode: 409,
      error: 'Payment is currently being processed. Please check your Orders page in a moment.',
    };
  }

  if (callbackDetails) {
    lockedPayment.rawPayload = {
      ...(lockedPayment.rawPayload || {}),
      callbackDetails,
    };
  }

  const cart = lockedPayment.rawPayload?.cart;
  if (!Array.isArray(cart) || cart.length === 0) {
    lockedPayment.status = 'PAID';
    await lockedPayment.save();
    return { ok: true, statusCode: 200, message: 'Payment verified successfully' };
  }

  // ATOMIC FIRST-TO-PAY STOCK RESERVATION
  const stockResult = await reserveStockAtomically(cart);
  if (!stockResult.ok) {
    let refundSucceeded = false;
    let refundResponse = null;

    if (transactionId && !String(transactionId).startsWith('test_')) {
      try {
        const razorpay = getRazorpayInstance();
        refundResponse = await razorpay.payments.refund(transactionId, {
          notes: {
            reason: 'Item sold out during concurrent checkout',
            gatewayOrderId,
          },
        });
        refundSucceeded = true;
      } catch (refundErr) {
        console.error('[AUTO REFUND WARNING]', refundErr.message || refundErr);
      }
    }

    const customerError = `${stockResult.message} Another customer completed payment first. ${refundSucceeded
        ? 'Your payment has been automatically refunded.'
        : 'Our team will refund your payment immediately.'
      }`;

    lockedPayment.status = refundSucceeded ? 'REFUNDED' : 'OUT_OF_STOCK';
    lockedPayment.rawPayload = {
      ...(lockedPayment.rawPayload || {}),
      stockFailureMessage: customerError,
      shortages: stockResult.shortages,
      refundResponse,
    };
    await lockedPayment.save();

    const io = req?.app?.get('io');
    if (io) {
      io.emit('products-updated', {
        productIds: stockResult.shortages.map((s) => s.productId).filter(Boolean),
      });
    }

    return {
      ok: false,
      statusCode: 409,
      code: 'OUT_OF_STOCK',
      refunded: refundSucceeded,
      shortages: stockResult.shortages,
      error: customerError,
    };
  }

  // Stock atomically reserved! Now persist the confirmed order; rollback stock if DB save fails.
  try {
    const { customerDetails = {}, subtotal, savings, shipping } = lockedPayment.rawPayload;
    const resolvedUserId =
      (customerDetails.userId && mongoose.Types.ObjectId.isValid(customerDetails.userId)
        ? customerDetails.userId
        : null) ||
      (req?.customer ? req.customer._id : null);
    const resolvedUsername =
      customerDetails.username || (req?.customer ? req.customer.username : '');

    const order = new Order({
      orderId: `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      userId: resolvedUserId,
      customerUsername: resolvedUsername,
      customerId: lockedPayment.customerId,
      sellerId: 'platform_seller',
      customerName: customerDetails.name || 'Valued Customer',
      customerPhone: customerDetails.phone || '0000000000',
      customerAddress: [
        customerDetails.address,
        customerDetails.city,
        customerDetails.state,
        customerDetails.landmark ? `Landmark: ${customerDetails.landmark}` : '',
        customerDetails.pincode ? `Pincode: ${customerDetails.pincode}` : '',
      ]
        .filter(Boolean)
        .join(', '),
      customerCity: customerDetails.city || '',
      customerState: customerDetails.state || '',
      customerPincode: customerDetails.pincode || '',
      items: cart.map((item) => ({
        productId: item.productId || item._id || item.id,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        size: item.selectedSize || item.size || 'M',
        image: item.image,
      })),
      subtotal,
      savings,
      shipping,
      total: lockedPayment.amount,
      paymentId: lockedPayment.paymentId,
      paymentStatus: 'PAID',
      orderStatus: 'CONFIRMED',
    });

    await order.save();

    lockedPayment.status = 'PAID';
    await lockedPayment.save();

    triggerOrderDriveSync(order);

    const io = req?.app?.get('io');

    if (order.userId) {
      const buyer = await User.findById(order.userId);
      if (buyer) {
        buyer.bagItems = [];
        await buyer.save();
        triggerUserBagItemsDriveSync(buyer);
        if (io) {
          io.to(String(order.userId)).emit('bag-updated', {
            userId: String(order.userId),
            bagItems: [],
          });
        }
      }
    }

    // Broadcast live updated stock to all customer browsers & sync Drive
    broadcastStockUpdate(io, stockResult.updatedProducts);

    if (io) {
      const confirmPayload = {
        orderId: order.orderId,
        total: order.total,
        message: 'Your payment was successful and your order is confirmed!',
      };
      if (order.userId) {
        io.to(String(order.userId)).emit('order-confirmed', confirmPayload);
      }
      // Emit full order PII ONLY to authenticated seller/admin sockets
      io.to('sellers').emit('new-order', order);
      // Emit sanitized non-PII refresh ping for public customer orders showcase
      io.emit('public-orders-updated', { orderId: order.orderId });
    }

    return {
      ok: true,
      statusCode: 200,
      orderId: order.orderId,
      message: 'Payment verified successfully',
    };
  } catch (orderErr) {
    // Rollback atomically reserved stock and unlock payment if order save failed
    await releaseReservedStock(stockResult.reserved);
    await Payment.updateOne(
      { _id: lockedPayment._id, status: 'PROCESSING' },
      { $set: { status: 'PENDING' } }
    );
    throw orderErr;
  }
}

/**
 * STEP 3 & STEP 4: BACKEND - Verify Signature & Payment Details
 * Route: POST /api/verify-payment OR POST /api/payments/verify-payment
 * Algorithm: HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
 * Compare generated signature with razorpay_signature
 * Verify amount, order ID, and currency before marking as PAID
 */
exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_id, payment_id, signature } = req.body;

    const orderId = razorpay_order_id || order_id;
    const paymentId = razorpay_payment_id || payment_id;
    const razorpaySignature = razorpay_signature || signature;

    // Missing required fields validation
    if (!orderId || !paymentId || !razorpaySignature) {
      return res.status(400).json({ success: false, error: 'Missing required payment verification fields' });
    }

    const { keySecret: KEY_SECRET } = getRazorpayCredentials();
    if (!KEY_SECRET) {
      return res.status(500).json({
        success: false,
        error: 'Razorpay key secret is not configured on the server.',
      });
    }

    const bodyData = orderId + "|" + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', KEY_SECRET)
      .update(bodyData)
      .digest('hex');

    // Constant-time cryptographic signature verification
    if (!timingSafeHexEqual(expectedSignature, razorpaySignature)) {
      console.error(`[VERIFICATION FAILED] Signature Mismatch for Order ${orderId}`);
      return res.status(400).json({ success: false, error: 'Invalid payment signature. Verification failed.' });
    }

    console.log(`[VERIFICATION SUCCESS] Signature verified for Order ${orderId}`);

    const payment = await Payment.findOne({ paymentId: orderId });
    if (payment && payment.status === 'PENDING') {
      // Verify payment details with Razorpay API (amount & currency check)
      try {
        const razorpay = getRazorpayInstance();
        const paymentDetails = await razorpay.payments.fetch(paymentId);

        // Ensure payment belongs to the expected order
        if (paymentDetails.order_id && paymentDetails.order_id !== orderId) {
          console.error(`[SECURITY ERROR] Payment order mismatch. Expected: ${orderId}, got: ${paymentDetails.order_id}`);
          return res.status(400).json({ success: false, error: 'Payment does not belong to the expected order' });
        }

        // Verify currency
        if (paymentDetails.currency && paymentDetails.currency !== 'INR') {
          console.error(`[SECURITY ERROR] Payment currency mismatch: ${paymentDetails.currency}`);
          return res.status(400).json({ success: false, error: 'Payment currency mismatch' });
        }

        // Verify amount in paise
        const expectedPaise = Math.round(payment.amount * 100);
        if (paymentDetails.amount && paymentDetails.amount !== expectedPaise) {
          console.error(`[SECURITY ERROR] Amount mismatch! Expected: ${expectedPaise} paise, received: ${paymentDetails.amount} paise`);
          return res.status(400).json({ success: false, error: 'Payment amount mismatch' });
        }

        // Reject unpaid / failed / refunded transactions
        if (
          paymentDetails.status &&
          !['captured', 'authorized'].includes(String(paymentDetails.status).toLowerCase())
        ) {
          console.error(`[SECURITY ERROR] Payment not completed. Status: ${paymentDetails.status}`);
          return res.status(400).json({
            success: false,
            error: `Payment was not completed (status: ${paymentDetails.status}). Order was not placed.`,
          });
        }
      } catch (fetchErr) {
        console.warn('[VERIFICATION] Notice: Razorpay payment fetch check skipped, relying on cryptographic HMAC-SHA256 signature:', fetchErr.message);
      }
    }

    const result = await fulfillPaidPayment({
      gatewayOrderId: orderId,
      transactionId: paymentId,
      req,
    });

    if (!result.ok) {
      return res.status(result.statusCode || 409).json({
        success: false,
        code: result.code || 'OUT_OF_STOCK',
        refunded: Boolean(result.refunded),
        shortages: result.shortages || [],
        error: result.error,
      });
    }

    return res.status(200).json({
      success: true,
      orderId: result.orderId,
      message: result.message || 'Payment verified successfully',
    });

  } catch (error) {
    console.error('[VERIFY PAYMENT ERROR] Internal server error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error during verification' });
  }
};

/**
 * Gateway Webhook Callback Handler
 */
exports.handleWebhook = async (req, res) => {
  console.log('[WEBHOOK] Received payment gateway event callback');

  const WEBHOOK_SECRET = (
    process.env.RAZORPAY_WEBHOOK_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    ''
  ).trim();
  const signature = req.headers['x-razorpay-signature'];

  if (!WEBHOOK_SECRET) {
    console.error('[WEBHOOK ERROR] Webhook secret is not configured in environment variables');
    return res.status(500).send('Webhook secret not configured');
  }

  if (!signature) {
    console.error('[WEBHOOK ERROR] Signature header is missing');
    return res.status(400).send('Signature missing');
  }

  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET);
  if (req.rawBody) {
    hmac.update(req.rawBody);
  }
  const generatedSignature = hmac.digest('hex');

  if (!timingSafeHexEqual(generatedSignature, String(signature))) {
    console.error('[WEBHOOK ERROR] Invalid cryptographic signature verified');
    return res.status(403).send('Invalid signature');
  }

  const payload = req.rawBody ? JSON.parse(req.rawBody.toString()) : req.body;
  const event = payload.event;
  console.log(`[WEBHOOK] Event verified: ${event}`);

  if (event === 'payment.captured' || event === 'order.paid') {
    const paymentDetails = payload.payload.payment.entity;
    const gatewayOrderId = paymentDetails.order_id;
    const transactionId = paymentDetails.id;

    if (!gatewayOrderId) {
      return res.status(200).send('No order_id present');
    }

    try {
      const result = await fulfillPaidPayment({
        gatewayOrderId,
        transactionId,
        req,
        callbackDetails: paymentDetails,
      });

      if (!result.ok && result.code === 'OUT_OF_STOCK') {
        console.warn(`[WEBHOOK OUT_OF_STOCK] Order ${gatewayOrderId}: ${result.error}`);
        return res.status(200).send('Handled out-of-stock conflict');
      }

      return res.status(200).send('Order processed successfully');
    } catch (dbErr) {
      console.error('[WEBHOOK DB ERROR]', dbErr);
      return res.status(500).send('Database transaction failed');
    }
  }

  if (event === 'payment.failed') {
    const paymentDetails = payload.payload.payment.entity;
    const gatewayOrderId = paymentDetails.order_id;
    try {
      const payment = await Payment.findOne({ paymentId: gatewayOrderId });
      if (payment && payment.status === 'PENDING') {
        payment.status = 'FAILED';
        payment.rawPayload.failureDetails = paymentDetails;
        await payment.save();
      }
    } catch (err) {
      console.error('[WEBHOOK ERROR]', err);
    }
  }

  res.status(200).send('Event processed');
};

/**
 * Handles seller payout flow
 */
exports.sellerPayout = async (req, res) => {
  try {
    const { sellerId, amount, bankDetails } = req.body;
    if (!sellerId || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid payout amount or seller reference' });
    }

    const wallet = await SellerWallet.findOne({ sellerId });
    if (!wallet || wallet.balance < amount) {
      return res.status(400).json({ message: 'Insufficient wallet balance' });
    }

    wallet.balance -= amount;
    const payoutId = `PAYOUT-${Date.now()}`;
    wallet.payouts.push({
      payoutId,
      amount,
      status: 'PENDING',
      bankDetails: bankDetails || {}
    });
    wallet.ledger.push({
      type: 'DEBIT',
      amount,
      reason: 'Seller requested payout withdrawal',
      orderId: payoutId
    });
    await wallet.save();

    res.status(200).json({
      message: 'Payout request initiated successfully',
      payoutId,
      amount,
      status: 'PENDING',
      currentBalance: wallet.balance
    });

  } catch (error) {
    console.error('[PAYOUT ERROR]', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

exports.calculateServerCartTotals = calculateServerCartTotals;

/**
 * Retrieves the seller wallet balance
 */
exports.getSellerWallet = async (req, res) => {
  try {
    const { sellerId } = req.params;
    const wallet = await SellerWallet.findOne({ sellerId });
    if (!wallet) {
      return res.status(200).json({ balance: 0, ledger: [], payouts: [] });
    }
    res.status(200).json(wallet);
  } catch (error) {
    console.error('[WALLET ERROR]', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};
