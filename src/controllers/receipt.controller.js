'use strict';

const incomingError = require('../utils/incoming-error');

const { getReceiptDetailService } = require('../services/receipt.service');

exports.getReceiptDetail = async (req, res) => {
  try {
    const identifier = req.params.identifier || req.params.receiptNo || req.params.paymentId;
    const data = await getReceiptDetailService(identifier);
    return res.status(200).json(data);
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};