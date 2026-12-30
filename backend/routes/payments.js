const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { optionalCustomerAuth } = require('../middleware/customerAuth');
const { requireAdminAuth } = require('../middleware/adminAuth');
const { paymentLimiter } = require('../middleware/rateLimitMiddleware');

// Route to create a secure Razorpay payment order
router.post('/create-order', paymentLimiter, optionalCustomerAuth, paymentController.createPaymentOrder);

// Route to verify Razorpay HMAC-SHA256 payment signature
router.post('/verify-payment', paymentLimiter, optionalCustomerAuth, paymentController.verifyPayment);

// Admin-only seller payout & wallet endpoints
router.post('/payout', requireAdminAuth, paymentController.sellerPayout);
router.get('/wallet/:sellerId', requireAdminAuth, paymentController.getSellerWallet);

// Payment Gateway webhook endpoint for cryptographically verified payment confirmation
router.post('/webhook', paymentController.handleWebhook);

module.exports = router;
