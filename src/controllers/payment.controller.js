'use strict';

const {
  listPaymentsService,
  checkoutDailyPassService,
  settlePartialPaymentService,
  markReceiptPrintedService,
} = require('../services/payment.service');
const { settleMemberBalanceService } = require('../services/memberLifecycle.service');

exports.listPayments = async (req, res) => {
  try {
    const payments = await listPaymentsService(req.query);
    return res.status(200).json({
      data: payments,
      payments,
      total: payments.length,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load payments.',
      error: err.message,
    });
  }
};

exports.checkoutDailyPass = async (req, res) => {
  try {
    const result = await checkoutDailyPassService(req.body);
    return res.status(201).json({
      message: 'Daily pass checkout completed.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to checkout daily pass.',
      error: err.message,
    });
  }
};

exports.settlePaymentByBody = async (req, res) => {
  try {
    const { payment_id, receipt_no, member_id } = req.body || {};
    let resolvedPaymentId = payment_id;

    if (!resolvedPaymentId && receipt_no) {
      const db = require('../models');
      const found = await db.Payment.findOne({
        where: { receipt_no: String(receipt_no).trim() },
      });
      if (found) {
        resolvedPaymentId = found.payment_id ?? found.id;
      }
    }

    if (resolvedPaymentId) {
      const result = await settlePartialPaymentService(
        resolvedPaymentId,
        req.body
      );
      return res.status(200).json({
        message: 'Payment balance settled.',
        payment: result.settlement_payment,
        ...result,
      });
    }

    if (member_id && /^\d+$/.test(String(member_id).trim())) {
      const result = await settleMemberBalanceService(
        Number(member_id),
        req.body
      );
      return res.status(200).json({
        message: 'Member balance settled.',
        payment: result.settlement_payment,
        ...result,
      });
    }

    return res.status(400).json({
      message: 'Valid payment_id or receipt_no is required to settle balance.',
    });
  } catch (err) {
    console.error('[settlePaymentByBody] error:', err);
    return res.status(err.statusCode || 500).json({
      message: err.original?.sqlMessage || err.message || 'Failed to settle payment.',
      remaining_amount: err.remaining_amount,
      error: err.original?.sqlMessage || err.message,
    });
  }
};

exports.settlePartialPayment = async (req, res) => {
  try {
    const result = await settlePartialPaymentService(req.params.paymentId, req.body);
    return res.status(200).json({
      message: 'Partial payment settled.',
      payment: result.settlement_payment,
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to settle partial payment.',
      remaining_amount: err.remaining_amount,
      error: err.message,
    });
  }
};

exports.markReceiptPrinted = async (req, res) => {
  try {
    const payment = await markReceiptPrintedService(req.params.identifier);
    return res.status(200).json({
      message: 'Receipt print recorded.',
      receipt: payment,
      payment,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update receipt print status.',
      error: err.message,
    });
  }
};