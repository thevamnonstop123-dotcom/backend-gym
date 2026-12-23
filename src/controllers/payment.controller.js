'use strict';

const {
  listPaymentsService,
  createPaymentRecord,
  checkoutDailyPassService,
  markReceiptPrintedService,
} = require('../services/payment.service');
const {
  registerMemberService,
  switchMemberPlanService,
  settleMemberBalanceService,
} = require('../services/memberLifecycle.service');

async function resolvePaymentId(identifier) {
  const cleanIdentifier = String(identifier ?? '').trim();
  if (!cleanIdentifier) return null;
  if (/^\d+$/.test(cleanIdentifier)) return cleanIdentifier;

  const db = require('../models');
  const payment = await db.Payment.findOne({
    where: { receipt_no: cleanIdentifier },
  });
  if (payment) return payment.payment_id ?? payment.id;

  const paymentIdMatch = cleanIdentifier.match(/^PAY-(\d+)$/i);
  return paymentIdMatch ? paymentIdMatch[1] : cleanIdentifier;
}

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

exports.createPayment = async (req, res) => {
  try {
    const input = req.body || {};
    const paymentType = String(input.payment_type || 'membership').toLowerCase();

    if (
      paymentType === 'registration' ||
      (input.full_name && input.phone && input.plan_id)
    ) {
      const result = await registerMemberService(input);
      return res.status(201).json({
        message: 'Registration and payment saved successfully.',
        ...result,
      });
    }

    if (
      input.member_id &&
      (input.new_plan_id ||
        input.plan_change === true ||
        input.plan_switch === true ||
        input.switch_from_subscription_id ||
        input.action === 'plan_change' ||
        input.action === 'plan_switch')
    ) {
      const result = await switchMemberPlanService(input.member_id, input);
      return res.status(201).json({
        message: 'Plan change payment saved successfully.',
        ...result,
      });
    }

    if (paymentType === 'daily') {
      const result = await checkoutDailyPassService(input);
      return res.status(201).json({
        message: 'Daily pass checkout completed.',
        ...result,
      });
    }

    if (!['membership', 'class'].includes(paymentType)) {
      return res.status(400).json({
        message: 'payment_type must be membership, registration, daily, or class.',
      });
    }
    if (input.amount === undefined && input.paid_amount_snapshot === undefined) {
      return res.status(400).json({
        message: 'amount or paid_amount_snapshot is required.',
      });
    }
    const amount = Number(input.paid_amount_snapshot ?? input.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({
        message: 'amount must be a non-negative number.',
      });
    }
    if (!input.payment_method) {
      return res.status(400).json({
        message: 'payment_method is required.',
      });
    }

    const payment = await createPaymentRecord(input);
    return res.status(201).json({
      message: 'Payment saved successfully.',
      payment,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to save payment.',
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
    const body = req.body || {};
    const { payment_id, receipt_no, member_id } = body;
    const paymentIdentifiers = [
      ...new Set(
        [receipt_no, payment_id]
          .map((identifier) => String(identifier ?? '').trim())
          .filter(Boolean)
      ),
    ];

    const db = require('../models');

    if (paymentIdentifiers.length > 0) {
      let resolvedPayment = null;
      for (const identifier of paymentIdentifiers) {
        const resolvedId = await resolvePaymentId(identifier);
        if (!resolvedId) continue;
        resolvedPayment = /^\d+$/.test(String(resolvedId))
          ? await db.Payment.findByPk(Number(resolvedId))
          : await db.Payment.findOne({ where: { receipt_no: identifier } });
        if (resolvedPayment) break;
      }

      if (!resolvedPayment) {
        return res.status(404).json({
          message: 'Payment record not found.',
          error: 'Payment record not found.',
        });
      }

      const rawMemberId = member_id || resolvedPayment.member_id || null;
      const targetMemberId =
        rawMemberId !== null && /^\d+$/.test(String(rawMemberId).trim())
          ? Number(rawMemberId)
          : null;

      // Allow pending registration payments (member_id === null) to reach
      // settleMemberBalanceService so pending_registration_data can be finalized.
      const result = await settleMemberBalanceService(targetMemberId, {
        ...body,
        payment_id: resolvedPayment.payment_id ?? resolvedPayment.id,
      });

      return res.status(200).json({
        message: 'Payment balance settled.',
        payment: result.settlement_payment,
        ...result,
      });
    }

    if (member_id && /^\d+$/.test(String(member_id).trim())) {
      const result = await settleMemberBalanceService(
        Number(member_id),
        body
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
    const db = require('../models');
    const resolvedId = await resolvePaymentId(req.params.paymentId);
    const payment = resolvedId
      ? /^\d+$/.test(String(resolvedId))
        ? await db.Payment.findByPk(Number(resolvedId))
        : await db.Payment.findOne({ where: { receipt_no: req.params.paymentId } })
      : null;

    if (!payment) {
      return res.status(404).json({
        message: 'Payment record not found.',
        error: 'Payment record not found.',
      });
    }

    const targetMemberId = payment.member_id ? Number(payment.member_id) : null;

    const result = await settleMemberBalanceService(targetMemberId, {
      ...(req.body || {}),
      payment_id: payment.payment_id ?? payment.id,
    });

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
    const identifier =
      req.params.identifier ||
      req.body?.identifier ||
      req.body?.payment_id ||
      req.body?.receipt_no;
    if (!identifier) {
      return res.status(400).json({
        message: 'payment_id or receipt_no is required to record receipt printing.',
      });
    }
    const payment = await markReceiptPrintedService(identifier);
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
function buildActorFromReq(req) {
  const user = req?.user;
  if (!user) return null;
  return {
    user_id: user.user_id ?? user.userId ?? user.id ?? null,
    name: user.name ?? user.full_name ?? user.email ?? null,
    email: user.email ?? null,
    role:
      typeof user.role === 'string'
        ? user.role
        : user.role?.name ?? user.role_name ?? null,
  };
}