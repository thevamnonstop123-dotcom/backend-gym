'use strict';

const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');

let authMiddleware = null;
try {
  const authMod = require('../middlewares/auth.middleware');
  authMiddleware =
    authMod.authenticate ||
    authMod.verifyToken ||
    authMod.requireAuth ||
    (typeof authMod === 'function' ? authMod : null);
} catch (_err) {
  authMiddleware = null;
}

if (typeof authMiddleware === 'function') {
  router.use(authMiddleware);
}

// List payments (?payment_type=&status=&q=)
router.get('/', paymentController.listPayments);

// Record a payment or complete a registration/payment workflow.
router.post('/', paymentController.createPayment);

// Daily pass checkout
router.post('/daily-pass/checkout', paymentController.checkoutDailyPass);

// Record a printed receipt by identifier in the URL or body.
router.post('/print-receipt', paymentController.markReceiptPrinted);
router.patch('/:identifier/print-receipt', paymentController.markReceiptPrinted);

// Settle balance via body ({ payment_id, settle_amount, ... })
router.post('/settle', paymentController.settlePaymentByBody);

// Settle by payment_id, PAY-{payment_id}, or receipt_no
router.post('/:paymentId/settle', paymentController.settlePartialPayment);

// Mark receipt printed (payment_id or receipt_no)
router.post('/:identifier/print-receipt', paymentController.markReceiptPrinted);

module.exports = router;