'use strict';

const express = require('express');
const router = express.Router();
const receiptController = require('../controllers/receipt.controller');
const paymentController = require('../controllers/payment.controller');

// Fetch full receipt by payment_id or receipt_no (e.g. /api/receipts/15 or /api/receipts/REG-2026-0001)
router.get('/:identifier', receiptController.getReceiptDetail);

// Record printing by receipt number or payment_id.
router.post('/:identifier/print', paymentController.markReceiptPrinted);

module.exports = router;