'use strict';

const { Op, fn, col, where: sqlWhere } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const { markSafeApplicationError } = require('../utils/safe-error-log');
const {
  generateCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');
const { toMyanmarDateOnly } = require('../utils/dateTime');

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
  if (Number.isNaN(d.getTime())) return new Date();
  d.setUTCDate(d.getUTCDate() + Math.max(0, parseInt(days || 0, 10)));
  return d;
}

function getMyanmarDateIso(dateObj = new Date()) {
  if (typeof toMyanmarDateOnly === 'function') {
    return toMyanmarDateOnly(dateObj);
  }
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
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

async function expireElapsedSubscriptions(tx = null) {
  if (!Subscription) return 0;

  const todayMmStr = getMyanmarDateIso(new Date());

  const [updatedCount] = await Subscription.update(
    {
      status: 'inactive',
    },
    {
      where: {
        status: 'active',
        [Op.and]: [
          sqlWhere(fn('DATE', col('end_date')), {
            [Op.lt]: todayMmStr,
          }),
        ],
      },
      transaction: tx,
    }
  );

  return updatedCount;
}

async function listSubscriptionsService({ status, member_id, q } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = normalizeSubStatusInput(status);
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
  const rawStatus = String(input.status || '').toLowerCase().trim();
  if (!ALLOWED_SUB_STATUSES.includes(rawStatus)) {
    const err = new Error(
      `Invalid subscription status. Allowed values: ${ALLOWED_SUB_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }
  const nextStatus = normalizeSubStatusInput(rawStatus);

  const tx = await sequelize.transaction();
  try {
    const subscription = await Subscription.findByPk(subscriptionId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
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
    const invalid = (message) => {
      const err = new Error(message);
      err.status = 400;
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      return markSafeApplicationError(err);
    };
    const {
      new_plan_id,
      promo_code,
      base_amount,
      paid_amount,
      start_date,
      payment_method = 'cash',
      mobile_provider = input.mobileProvider,
      reference_id,
      payment_proof_url,
    } = input;

    if (!new_plan_id) {
      const err = new Error('new_plan_id is required.');
      err.statusCode = 400;
      throw err;
    }

    const currentSub = await Subscription.findByPk(subscriptionId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!currentSub) {
      const err = new Error('Subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    const newPlan = MembershipPlan
      ? await MembershipPlan.findByPk(new_plan_id, {
          transaction: tx,
          lock: tx.LOCK.UPDATE,
        })
      : null;

    if (!newPlan) {
      const err = new Error('Target membership plan not found.');
      err.statusCode = 404;
      throw err;
    }
    if (newPlan.status !== 'active') {
      throw invalid('Target membership plan is not active.');
    }

    const now = new Date();
    const hasStartDate = start_date !== undefined && start_date !== null;
    if (hasStartDate && !(
      (typeof start_date === 'string' && start_date.trim() !== '') ||
      (typeof start_date === 'number' && Number.isFinite(start_date)) ||
      start_date instanceof Date
    )) {
      throw invalid('start_date must be a valid date.');
    }
    const startedAt = start_date ? new Date(start_date) : now;
    const datePrefix = typeof start_date === 'string' && start_date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T)/);
    if (Number.isNaN(startedAt.getTime())) {
      throw invalid('start_date must be a valid date.');
    }
    if (datePrefix) {
      const dateOnly = `${datePrefix[1]}-${datePrefix[2].padStart(2, '0')}-${datePrefix[3].padStart(2, '0')}`;
      const calendarDate = new Date(`${dateOnly}T00:00:00.000Z`);
      if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== dateOnly) {
        throw invalid('start_date must be a valid date.');
      }
    }
    const effectiveDate = getMyanmarDateIso(startedAt);

    const cleanCode = normalizeEmptyToNull(promo_code);
    let promotion = null;
    if (cleanCode && Promotion) {
      promotion = await Promotion.findOne({
        where: { code: cleanCode.toUpperCase() },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!promotion) {
        const err = new Error('Selected promotion was not found.');
        err.statusCode = 400;
        throw err;
      }
      if (promotion.status !== 'active') {
        const err = new Error('Selected promotion is not active.');
        err.statusCode = 400;
        throw err;
      }
      const startDate = promotion.start_date
        ? String(promotion.start_date).slice(0, 10)
        : null;
      const endDate = promotion.end_date
        ? String(promotion.end_date).slice(0, 10)
        : null;
      if ((startDate && effectiveDate < startDate) || (endDate && effectiveDate > endDate)) {
        const err = new Error('Selected promotion is not effective today.');
        err.statusCode = 400;
        throw err;
      }
      if (
        promotion.max_uses !== null &&
        promotion.max_uses !== undefined &&
        Number(promotion.used_count || 0) >= Number(promotion.max_uses)
      ) {
        const err = new Error('Selected promotion has reached its usage limit.');
        err.statusCode = 409;
        throw err;
      }
    }

    const durationMonths = Math.max(
      1,
      parseInt(newPlan.duration_months ?? newPlan.months ?? 1, 10)
    );
    const durationDays = Math.max(
      1,
      parseInt(newPlan.duration_days ?? newPlan.days ?? durationMonths * 30, 10)
    );
    const rawBase = Math.max(0, roundMoney(newPlan.price));
    if (base_amount !== undefined && base_amount !== null) {
      const validType = typeof base_amount === 'number' ||
        (typeof base_amount === 'string' && base_amount.trim() !== '');
      const suppliedBase = validType ? Number(base_amount) : NaN;
      if (!Number.isFinite(suppliedBase) || suppliedBase !== rawBase) {
        throw invalid('base_amount must match the selected plan price.');
      }
    }

    let discountAmount = 0;
    let bonusDays = 0;
    let promotionId = null;

    if (promotion) {
      promotionId = promotion.promotion_id ?? promotion.id ?? null;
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
    const totalDays = Math.max(1, durationDays + bonusDays);
    const expiresAt = addDays(startedAt, totalDays - 1);

    let requestedPaid = netTotal;
    if (paid_amount !== undefined && paid_amount !== null) {
      const validType = typeof paid_amount === 'number' ||
        (typeof paid_amount === 'string' && paid_amount.trim() !== '');
      const amount = validType ? Number(paid_amount) : NaN;
      if (!Number.isFinite(amount) || amount < 0 || amount > netTotal) {
        throw invalid('paid_amount must be a valid amount between zero and the required total.');
      }
      if (amount < netTotal) {
        throw invalid('Full payment is required for a direct plan change.');
      }
      requestedPaid = roundMoney(amount);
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
    const receiptNo = generateCode('REG', linkedCodeNumber);

    const newSub = await Subscription.create(
      {
        subscription_code: generateCode('SUB', linkedCodeNumber),
        member_id: currentSub.member_id,
        plan_id: newPlan.plan_id ?? newPlan.id,
        promotion_id: promotionId,
        switched_from_subscription_id: currentSubPk,
        plan_name_snapshot: newPlan.name || 'Switched Plan',
        duration_months_snapshot: durationMonths,
        promo_code_snapshot: promotion?.code || cleanCode,
        base_price_snapshot: rawBase,
        registration_fee_snapshot: 0,
        discount_amount_snapshot: discountAmount,
        final_amount_snapshot: netTotal,
        bonus_days: bonusDays,
        start_date: startedAt,
        end_date: expiresAt,
        last_paid_date: getMyanmarDateIso(now),
        last_receipt_no: receiptNo,
        status: 'active',
        created_at: now,
        updated_at: now,
      },
      { transaction: tx }
    );

    const newSubPk = newSub.subscription_id ?? newSub.id;

    await currentSub.update(
      {
        status: 'switched',
        switched_to_subscription_id: newSubPk,
        updated_at: now,
      },
      { transaction: tx }
    );

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'REG',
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
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: paymentStatus,
      },
      tx
    );

    if (promotion && promotionId && paymentStatus !== 'failed') {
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
      subscription_status = 'active',
      extend_days,
      end_date,
    } = input;

    let subscription = null;
    if (subscription_id) {
      subscription = await Subscription.findByPk(subscription_id, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    } else if (stripe_subscription_id) {
      subscription = await Subscription.findOne({
        where: { stripe_subscription_id },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    } else if (member_id) {
      subscription = await Subscription.findOne({
        where: { member_id },
        order: [['subscription_id', 'DESC']],
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    }

    if (!subscription) {
      const err = new Error('Matching subscription not found for Stripe sync.');
      err.statusCode = 404;
      throw err;
    }

    const rawStatus = String(subscription_status || '').toLowerCase().trim();
    const subUpdates = {
      status: ALLOWED_SUB_STATUSES.includes(rawStatus)
        ? normalizeSubStatusInput(rawStatus)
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
  expireElapsedSubscriptions,
};
