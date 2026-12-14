'use strict';

const db = require('../models');

const { Payment, Member, Subscription, DailyPass } = db;

async function getReceiptDetailService(identifier) {
  const cleanId = String(identifier || '').trim();
  if (!cleanId) {
    const err = new Error('Receipt number or payment ID is required.');
    err.statusCode = 400;
    throw err;
  }

  const isNumericId = /^\d+$/.test(cleanId);
  const where = isNumericId ? { payment_id: Number(cleanId) } : { receipt_no: cleanId };

  let payment = await Payment.findOne({
    where,
    include: [
      {
        model: Member,
        as: 'member',
        required: false,
      },
      {
        model: Subscription,
        as: 'subscription',
        required: false,
      },
      {
        model: DailyPass,
        as: 'dailyPass',
        required: false,
      },
      {
        model: Payment,
        as: 'settledFromPayment',
        required: false,
      },
    ],
  });

  // Fallback if someone passes a numeric receipt code string
  if (!payment && isNumericId) {
    payment = await Payment.findOne({
      where: { receipt_no: cleanId },
      include: [
        { model: Member, as: 'member', required: false },
        { model: Subscription, as: 'subscription', required: false },
        { model: DailyPass, as: 'dailyPass', required: false },
        { model: Payment, as: 'settledFromPayment', required: false },
      ],
    });
  }

  if (!payment) {
    const err = new Error('Receipt record not found.');
    err.statusCode = 404;
    throw err;
  }

  const settlementPayments = await Payment.findAll({
    where: { settled_from_payment_id: payment.payment_id },
    order: [['payment_id', 'ASC']],
  });

  return {
    receipt: payment,
    member: payment.member || null,
    subscription: payment.subscription || null,
    dailyPass: payment.dailyPass || null,
    settledFromPayment: payment.settledFromPayment || null,
    settlementPayments,
  };
}

module.exports = {
  getReceiptDetailService,
};