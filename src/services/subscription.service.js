'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const { generateCode, nextSharedSequenceNumber } = require('../utils/codeGenerator');

const {
  sequelize,
  Subscription,
  Member,
  Payment,
  MembershipPlan,
  Promotion,
} = db;

function toNumber(val, fallback = 0) {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function roundMoney(val) {
  return Math.round(toNumber(val, 0) * 100) / 100;
}

function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + Math.max(0, parseInt(days || 0, 10)));
  return d;
}

const ALLOWED_SUB_STATUSES = [
  'active',
  'inactive',
  'cancel',
  'cancelled',
  'expired',
  'switched',
  'paused',
  'pending',
];

function normalizeSubStatusInput(rawStatus) {
  const s = String(rawStatus || '').toLowerCase().trim();
  if (s === 'cancelled' || s === 'canceled') return 'cancel';
  return s;
}

async function listSubscriptionsService({ status, member_id, q } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = String(status).toLowerCase();
  }

  if (member_id) {
    where.member_id = member_id;
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { plan_name_snapshot: { [Op.like]: term } },
      { promo_code_snapshot: { [Op.like]: term } },
      { stripe_subscription_id: { [Op.like]: term } },
      { '$member.full_name$': { [Op.like]: term } },
      { '$member.member_code$': { [Op.like]: term } },
      { '$member.phone$': { [Op.like]: term } },
    ];
  }

  const subscriptions = await Subscription.findAll({
    where,
    include: [
      {
        model: Member,
        as: 'member',
        attributes: ['member_id', 'member_code', 'full_name', 'phone', 'email', 'status'],
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
    order: [['subscription_id', 'DESC']],
  });

  return subscriptions;
}

async function getSubscriptionByIdService(subscriptionId) {
  const subscription = await Subscription.findByPk(subscriptionId, {
    include: [
      {
        model: Member,
        as: 'member',
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
  });

  if (!subscription) {
    const err = new Error('Subscription not found.');
    err.statusCode = 404;
    throw err;
  }

  return subscription;
}

async function updateSubscriptionStatusService(subscriptionId, input = {}) {
  const nextStatus = String(input.status || '').toLowerCase();
  if (!ALLOWED_SUB_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid subscription status. Allowed values: ${ALLOWED_SUB_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const tx = await sequelize.transaction();
  try {
    const subscription = await Subscription.findByPk(subscriptionId, { transaction: tx });
    if (!subscription) {
      const err = new Error('Subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    const updates = { status: nextStatus };

    if (input.end_date) {
      updates.end_date = new Date(input.end_date);
    } else if (parseInt(input.extend_days || 0, 10) > 0) {
      const currentEnd = subscription.end_date ? new Date(subscription.end_date) : new Date();
      updates.end_date = addDays(currentEnd, parseInt(input.extend_days, 10));
    }

    await subscription.update(updates, { transaction: tx });
    await tx.commit();
    return subscription;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function changeSubscriptionPlanService(subscriptionId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      new_plan_id,
      promo_code,
      base_amount,
      paid_amount,
      start_date,
      payment_method = 'cash',
      mobile_provider,
      reference_id,
      payment_proof_url,
      currency = 'MMK',
    } = input;

    if (!new_plan_id) {
      const err = new Error('new_plan_id is required.');
      err.statusCode = 400;
      throw err;
    }

    const currentSub = await Subscription.findByPk(subscriptionId, { transaction: tx });
    if (!currentSub) {
      const err = new Error('Subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    const newPlan = MembershipPlan
      ? await MembershipPlan.findByPk(new_plan_id, { transaction: tx })
      : null;

    if (!newPlan) {
      const err = new Error('Target membership plan not found.');
      err.statusCode = 404;
      throw err;
    }

    const cleanCode = normalizeEmptyToNull(promo_code);
    const promotion = cleanCode && Promotion
      ? await Promotion.findOne({
          where: { code: cleanCode.toUpperCase(), status: 'active' },
          transaction: tx,
        })
      : null;

    const durationDays = Math.max(
      1,
      parseInt(newPlan.duration_days ?? newPlan.days ?? 30, 10)
    );
    const rawBase =
      base_amount !== undefined && base_amount !== null
        ? Math.max(0, roundMoney(base_amount))
        : Math.max(0, roundMoney(newPlan.price));

    let discountAmount = 0;
    let bonusDays = 0;
    let promotionId = null;

    if (promotion) {
      promotionId = promotion.promotion_id ?? null;
      if (promotion.benefit_type === 'discount_percent' && promotion.discount_percent != null) {
        discountAmount = (rawBase * toNumber(promotion.discount_percent, 0)) / 100;
      } else if (promotion.discount_amount != null) {
        discountAmount = toNumber(promotion.discount_amount, 0);
      } else if (promotion.discount_percent != null) {
        discountAmount = (rawBase * toNumber(promotion.discount_percent, 0)) / 100;
      }
      discountAmount = Math.min(rawBase, Math.max(0, roundMoney(discountAmount)));
      bonusDays = Math.max(0, parseInt(promotion.bonus_days || 0, 10));
    }

    const netTotal = Math.max(0, roundMoney(rawBase - discountAmount));
    const startedAt = start_date ? new Date(start_date) : new Date();
    const expiresAt = addDays(startedAt, durationDays + bonusDays);

    const requestedPaid =
      paid_amount !== undefined && paid_amount !== null
        ? Math.max(0, roundMoney(paid_amount))
        : netTotal;

    if (requestedPaid > netTotal && netTotal > 0) {
      const err = new Error('paid_amount cannot exceed net total amount.');
      err.statusCode = 400;
      throw err;
    }

    const effectivePaid = netTotal > 0 ? Math.min(netTotal, requestedPaid) : requestedPaid;
    const remainingAmount = Math.max(0, roundMoney(netTotal - effectivePaid));
    const paymentStatus =
      remainingAmount > 0 && effectivePaid > 0
        ? 'partial'
        : remainingAmount > 0 && effectivePaid === 0
          ? 'pending'
          : 'paid';

    const currentSubPk = currentSub.subscription_id ?? currentSub.id;
    const linkedCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('SWT', linkedCodeNumber);

    const newSub = await Subscription.create(
      {
        subscription_code: generateCode('SUB', linkedCodeNumber),
        member_id: currentSub.member_id,
        plan_id: newPlan.plan_id ?? newPlan.id,
        promotion_id: promotionId,
        switched_from_subscription_id: currentSubPk,
        plan_name_snapshot: newPlan.name || 'Switched Plan',
        promo_code_snapshot: promotion?.code || cleanCode,
        base_price_snapshot: rawBase,
        discount_amount_snapshot: discountAmount,
        final_price_snapshot: netTotal,
        duration_days_snapshot: durationDays,
        bonus_days_snapshot: bonusDays,
        start_date: startedAt,
        end_date: expiresAt,
        status: 'active',
        created_at: new Date(),
      },
      { transaction: tx }
    );

    const newSubPk = newSub.subscription_id ?? newSub.id;

    await currentSub.update(
      {
        status: 'switched',
        switched_to_subscription_id: newSubPk,
      },
      { transaction: tx }
    );

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'SWT',
        payment_type: 'membership',
        member_id: currentSub.member_id,
        subscription_id: newSubPk,
        item_name_snapshot: `${newSub.plan_name_snapshot} (Plan Change)`,
        promo_code_snapshot: promotion?.code || cleanCode,
        base_amount_snapshot: rawBase,
        discount_amount_snapshot: discountAmount,
        paid_amount_snapshot: effectivePaid,
        amount: effectivePaid,
        remaining_amount: remainingAmount,
        currency,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: paymentStatus,
      },
      tx
    );

    if (promotion && promotionId) {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      previous_subscription: currentSub,
      subscription: newSub,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function syncStripeBillingService(input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      subscription_id,
      member_id,
      stripe_subscription_id,
      stripe_customer_id,
      stripe_invoice_id,
      stripe_payment_intent_id,
      amount_paid,
      currency = 'USD',
      subscription_status = 'active',
      extend_days,
      end_date,
    } = input;

    let subscription = null;
    if (subscription_id) {
      subscription = await Subscription.findByPk(subscription_id, { transaction: tx });
    } else if (stripe_subscription_id) {
      subscription = await Subscription.findOne({
        where: { stripe_subscription_id },
        transaction: tx,
      });
    } else if (member_id) {
      subscription = await Subscription.findOne({
        where: { member_id },
        order: [['subscription_id', 'DESC']],
        transaction: tx,
      });
    }

    if (!subscription) {
      const err = new Error('Matching subscription not found for Stripe sync.');
      err.statusCode = 404;
      throw err;
    }

    const subUpdates = {
      status: ALLOWED_SUB_STATUSES.includes(String(subscription_status).toLowerCase())
        ? String(subscription_status).toLowerCase()
        : subscription.status,
    };

    if (stripe_subscription_id) subUpdates.stripe_subscription_id = stripe_subscription_id;
    if (stripe_customer_id) subUpdates.stripe_customer_id = stripe_customer_id;
    if (end_date) {
      subUpdates.end_date = new Date(end_date);
    } else if (parseInt(extend_days || 0, 10) > 0) {
      const base = subscription.end_date ? new Date(subscription.end_date) : new Date();
      subUpdates.end_date = addDays(base, parseInt(extend_days, 10));
    }

    await subscription.update(subUpdates, { transaction: tx });

    let payment = null;
    const paidVal = roundMoney(amount_paid);
    if (paidVal > 0 || stripe_invoice_id || stripe_payment_intent_id) {
      payment = await createPaymentRecord(
        {
          receiptPrefix: 'STP',
          payment_type: 'membership',
          member_id: subscription.member_id,
          subscription_id: subscription.subscription_id ?? subscription.id,
          item_name_snapshot: `${subscription.plan_name_snapshot || 'Membership'} (Stripe Sync)`,
          base_amount_snapshot: paidVal,
          discount_amount_snapshot: 0,
          paid_amount_snapshot: paidVal,
          amount: paidVal,
          remaining_amount: 0,
          currency: String(currency || 'USD').toUpperCase(),
          payment_method: 'card',
          reference_id: stripe_invoice_id || stripe_payment_intent_id || null,
          stripe_invoice_id: normalizeEmptyToNull(stripe_invoice_id),
          stripe_payment_intent_id: normalizeEmptyToNull(stripe_payment_intent_id),
          status: 'paid',
        },
        tx
      );
    }

    await tx.commit();
    return {
      subscription,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  listSubscriptionsService,
  getSubscriptionByIdService,
  updateSubscriptionStatusService,
  changeSubscriptionPlanService,
  syncStripeBillingService,
};
