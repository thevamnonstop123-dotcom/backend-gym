'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const receiptController = require('../controllers/receipt.controller');
const paymentController = require('../controllers/payment.controller');

// Fetch full receipt by payment_id or receipt_no (e.g. /api/receipts/15 or /api/receipts/REG-2026-0001)
router.get('/:identifier', authorize(...P.PAYMENT_READ), receiptController.getReceiptDetail);

// Record printing by receipt number or payment_id.
router.post('/:identifier/print', authorize(...P.PAYMENT_CREATE), paymentController.markReceiptPrinted);

module.exports = router;