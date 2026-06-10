const express = require('express');
const router = express.Router();
const PaymentsController = require('./payments.controller');
const PaymentsWebhook = require('./payments.webhook');
const { authMiddleware } = require('../../middleware/auth');

// Webhook routes (no auth, public)
router.post('/webhook/paystack', PaymentsWebhook.handlePaystack);
router.post('/webhook/flutterwave', PaymentsWebhook.handleFlutterwave);

// Protected routes
router.use(authMiddleware);
router.post('/initialize', PaymentsController.initializePayment);
router.get('/verify', PaymentsController.verifyPayment);
router.get('/packages', PaymentsController.getCoinPackages);

module.exports = router;