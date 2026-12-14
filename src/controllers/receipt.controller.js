'use strict';

const { getReceiptDetailService } = require('../services/receipt.service');

exports.getReceiptDetail = async (req, res) => {
  try {
    const identifier = req.params.identifier || req.params.receiptNo || req.params.paymentId;
    const data = await getReceiptDetailService(identifier);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load receipt details.',
      error: err.message,
    });
  }
};