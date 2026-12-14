'use strict';

const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');

// List payments (?payment_type=&status=&q=)
router.get('/', paymentController.listPayments);

// Daily pass checkout
router.post('/daily-pass/checkout', paymentController.checkoutDailyPass);

// Settle balance via body ({ payment_id, settle_amount, ... })
router.post('/settle', paymentController.settlePaymentByBody);

// Settle partial/pending payment balance by paymentId
router.post('/:paymentId/settle', paymentController.settlePartialPayment);

// Mark receipt printed & increment print_count (payment_id or receipt_no)
router.post('/:identifier/print-receipt', paymentController.markReceiptPrinted);

module.exports = router;