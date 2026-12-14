'use strict';

const express = require('express');
const router = express.Router();
const receiptController = require('../controllers/receipt.controller');

// Fetch full receipt by payment_id or receipt_no (e.g. /api/receipts/15 or /api/receipts/REG-2026-0001)
router.get('/:identifier', receiptController.getReceiptDetail);

module.exports = router;