'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const {
  generateReceiptNo,
  generateCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');

const {
  sequelize,
  Member,
  Subscription,
  Payment,
  DailyPass,
  Promotion,
  MembershipPlan,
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

function parsePendingRegistrationData(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }
  return {};
}

function computeDiscount({ baseAmount, promotion, promoCode }) {
  const safeBase = Math.max(0, roundMoney(baseAmount));
  if (!promotion) {
    return {
      promotionId: null,
      promoCodeSnapshot: normalizeEmptyToNull(promoCode),
      discountAmount: 0,
      bonusDays: 0,
    };
  }

  let discountAmount = 0;
  if (
    promotion.benefit_type === 'discount_percent' &&
    promotion.discount_percent != null
  ) {
    discountAmount =
      (safeBase * toNumber(promotion.discount_percent, 0)) / 100;
  } else if (promotion.discount_amount != null) {
    discountAmount = toNumber(promotion.discount_amount, 0);
  } else if (promotion.discount_percent != null) {
    discountAmount =
      (safeBase * toNumber(promotion.discount_percent, 0)) / 100;
  }

  discountAmount = Math.min(safeBase, Math.max(0, roundMoney(discountAmount)));

  return {
    promotionId: promotion.promotion_id ?? null,
    promoCodeSnapshot: promotion.code || normalizeEmptyToNull(promoCode),
    discountAmount,
    bonusDays: Math.max(0, parseInt(promotion.bonus_days || 0, 10)),
  };
}

function serializePaymentRow(row) {
  const plain =
    row && typeof row.toJSON === 'function' ? row.toJSON() : { ...row };
  const memberObj = plain.member || {};
  const subObj = plain.subscription || {};

  const resolvedMemberName =
    plain.member_name || memberObj.full_name || plain.guest_name || null;

  const resolvedMemberCode = plain.member_code || memberObj.member_code || null;

  const resolvedPhone =
    plain.phone ||
    plain.member_phone ||
    memberObj.phone ||
    plain.guest_phone ||
    null;

  const resolvedSubCode =
    plain.subscription_code || subObj.subscription_code || null;

  return {
    ...plain,
    member_id: plain.member_id ?? memberObj.member_id ?? null,
    member_code: resolvedMemberCode,
    member_name: resolvedMemberName,
    payer_name: plain.payer_name || resolvedMemberName,
    payer_code: plain.payer_code || resolvedMemberCode,
    phone: resolvedPhone,
    member_phone: plain.member_phone || resolvedPhone,
    payer_phone: plain.payer_phone || resolvedPhone,
    subscription_code: resolvedSubCode,
  };
}

async function createPaymentRecord(payload, externalTx = null) {
  const ownTx = !externalTx;
  const tx = externalTx || (await sequelize.transaction());

  try {
    const baseAmount = Math.max(
      0,
      roundMoney(payload.base_amount_snapshot ?? payload.amount)
    );
    const discountAmount = Math.max(
      0,
      roundMoney(payload.discount_amount_snapshot ?? 0)
    );
    const netTotal = Math.max(0, roundMoney(baseAmount - discountAmount));

    const requestedPaid =
      payload.paid_amount_snapshot !== undefined &&
      payload.paid_amount_snapshot !== null
        ? Math.max(0, roundMoney(payload.paid_amount_snapshot))
        : Math.max(0, roundMoney(payload.amount));

    const effectivePaid = Math.min(
      netTotal > 0 ? netTotal : requestedPaid,
      requestedPaid
    );
    const remainingAmount =
      payload.remaining_amount !== undefined && payload.remaining_amount !== null
        ? Math.max(0, roundMoney(payload.remaining_amount))
        : Math.max(0, roundMoney(netTotal - effectivePaid));

    let resolvedStatus = 'paid';
    if (
      payload.status &&
      ['pending', 'partial', 'paid', 'failed', 'refunded'].includes(
        String(payload.status).toLowerCase()
      )
    ) {
      resolvedStatus = String(payload.status).toLowerCase();
    } else if (remainingAmount > 0 && effectivePaid > 0) {
      resolvedStatus = 'partial';
    } else if (remainingAmount > 0 && effectivePaid === 0) {
      resolvedStatus = 'pending';
    }

    const receiptNo =
      payload.receipt_no ||
      (await generateReceiptNo(Payment, payload.receiptPrefix || 'RCP', tx));

    const payment = await Payment.create(
      {
        receipt_no: receiptNo,
        payment_type: payload.payment_type || 'membership',
        member_id: payload.member_id || null,
        subscription_id: payload.subscription_id || null,
        pending_registration_data: payload.pending_registration_data || null,
        daily_pass_id: payload.daily_pass_id || null,
        settled_from_payment_id: payload.settled_from_payment_id || null,
        settled_from_receipt_no: normalizeEmptyToNull(
          payload.settled_from_receipt_no
        ),
        item_name_snapshot: normalizeEmptyToNull(payload.item_name_snapshot),
        promo_code_snapshot: normalizeEmptyToNull(payload.promo_code_snapshot),
        base_amount_snapshot: baseAmount,
        discount_amount_snapshot: discountAmount,
        paid_amount_snapshot: effectivePaid,
        amount: effectivePaid,
        remaining_amount: remainingAmount,
        currency: String(payload.currency || 'MMK').toUpperCase(),
        payment_method: String(payload.payment_method || 'cash').toLowerCase(),
        mobile_provider: normalizeEmptyToNull(payload.mobile_provider),
        reference_id: normalizeEmptyToNull(payload.reference_id),
        payment_proof_url: normalizeEmptyToNull(payload.payment_proof_url),
        stripe_invoice_id: normalizeEmptyToNull(payload.stripe_invoice_id),
        stripe_payment_intent_id: normalizeEmptyToNull(
          payload.stripe_payment_intent_id
        ),
        receipt_printed: 0,
        print_count: 0,
        status: resolvedStatus,
        paid_at:
          payload.paid_at !== undefined
            ? payload.paid_at
            : effectivePaid > 0
              ? new Date()
              : null,
        created_at: new Date(),
      },
      { transaction: tx }
    );

    if (ownTx) {
      await tx.commit();
    }
    return payment;
  } catch (err) {
    if (ownTx) {
      await tx.rollback();
    }
    throw err;
  }
}

async function checkoutDailyPassService(input) {
  const tx = await sequelize.transaction();
  try {
    const {
      member_id,
      guest_name,
      guest_phone,
      pass_name,
      plan_id,
      base_amount,
      paid_amount,
      payment_method = 'cash',
      mobile_provider,
      reference_id,
      payment_proof_url,
      promo_code,
      currency = 'MMK',
      visit_date,
      status,
    } = input;

    let plan = null;
    if (plan_id && MembershipPlan) {
      plan = await MembershipPlan.findByPk(plan_id, { transaction: tx });
    }

    const rawBase =
      base_amount !== undefined && base_amount !== null
        ? toNumber(base_amount, 0)
        : toNumber(plan?.price, 0);

    if (rawBase <= 0) {
      const err = new Error('Valid daily pass base_amount is required.');
      err.statusCode = 400;
      throw err;
    }

    let promotion = null;
    const cleanCode = normalizeEmptyToNull(promo_code);
    if (cleanCode && Promotion) {
      promotion = await Promotion.findOne({
        where: { code: cleanCode.toUpperCase(), status: 'active' },
        transaction: tx,
      });
    }

    const promoCalc = computeDiscount({
      baseAmount: rawBase,
      promotion,
      promoCode: cleanCode,
    });

    const netTotal = Math.max(0, roundMoney(rawBase - promoCalc.discountAmount));
    const requestedPaid =
      paid_amount !== undefined && paid_amount !== null
        ? Math.max(0, toNumber(paid_amount, 0))
        : netTotal;

    const effectivePaid = Math.min(netTotal, roundMoney(requestedPaid));
    const remainingAmount = Math.max(0, roundMoney(netTotal - effectivePaid));

    let resolvedStatus = 'paid';
    if (
      status &&
      ['pending', 'partial', 'paid', 'failed', 'refunded'].includes(
        String(status).toLowerCase()
      )
    ) {
      resolvedStatus = String(status).toLowerCase();
    } else if (remainingAmount > 0 && effectivePaid > 0) {
      resolvedStatus = 'partial';
    } else if (remainingAmount > 0 && effectivePaid === 0) {
      resolvedStatus = 'pending';
    }

    const itemNameSnapshot =
      normalizeEmptyToNull(pass_name) || plan?.name || 'Daily Pass';

    let dailyPassId = null;
    if (DailyPass) {
      const createdPass = await DailyPass.create(
        {
          member_id: member_id || null,
          guest_name: normalizeEmptyToNull(guest_name),
          guest_phone: normalizeEmptyToNull(guest_phone),
          pass_name: itemNameSnapshot,
          price: netTotal,
          visit_date: visit_date || new Date(),
          status: resolvedStatus === 'failed' ? 'cancel' : 'active',
          created_at: new Date(),
        },
        { transaction: tx }
      );
      dailyPassId = createdPass.daily_pass_id ?? createdPass.id ?? null;
    }

    const receiptNo = await generateReceiptNo(Payment, 'PAS', tx);

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'PAS',
        payment_type: 'daily',
        member_id: member_id || null,
        subscription_id: null,
        daily_pass_id: dailyPassId,
        item_name_snapshot: itemNameSnapshot,
        promo_code_snapshot: promoCalc.promoCodeSnapshot,
        base_amount_snapshot: rawBase,
        discount_amount_snapshot: promoCalc.discountAmount,
        paid_amount_snapshot: effectivePaid,
        amount: effectivePaid,
        remaining_amount: remainingAmount,
        currency,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: resolvedStatus,
      },
      tx
    );

    if (promotion && promoCalc.promotionId && resolvedStatus !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      payment: serializePaymentRow(payment),
      daily_pass_id: dailyPassId,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function listPaymentsService({ payment_type, status, q } = {}) {
  const where = {};

  if (payment_type && String(payment_type).toLowerCase() !== 'all') {
    where.payment_type = String(payment_type).toLowerCase();
  }

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = String(status).toLowerCase();
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { receipt_no: { [Op.like]: term } },
      { reference_id: { [Op.like]: term } },
      { item_name_snapshot: { [Op.like]: term } },
      { promo_code_snapshot: { [Op.like]: term } },
      { settled_from_receipt_no: { [Op.like]: term } },
      { '$member.full_name$': { [Op.like]: term } },
      { '$member.member_code$': { [Op.like]: term } },
      { '$member.phone$': { [Op.like]: term } },
      { '$subscription.subscription_code$': { [Op.like]: term } },
    ];
  }

  const payments = await Payment.findAll({
    where,
    include: [
      {
        model: Member,
        as: 'member',
        attributes: ['member_id', 'member_code', 'full_name', 'phone', 'email'],
        required: false,
      },
      {
        model: Subscription,
        as: 'subscription',
        attributes: [
          'subscription_id',
          'subscription_code',
          'plan_name_snapshot',
          'status',
        ],
        required: false,
      },
    ],
    order: [
      ['paid_at', 'DESC'],
      ['payment_id', 'DESC'],
    ],
  });

  return payments.map(serializePaymentRow);
}

async function settlePartialPaymentService(paymentId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      settle_amount,
      payment_method = 'cash',
      mobile_provider,
      reference_id,
      payment_proof_url,
    } = input;

    const original = await Payment.findByPk(paymentId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!original) {
      const err = new Error('Payment record not found.');
      err.statusCode = 404;
      throw err;
    }

    const latestSettlement = await Payment.findOne({
      where: { settled_from_payment_id: original.payment_id },
      order: [['payment_id', 'DESC']],
      transaction: tx,
    });
    const currentRemaining = Math.max(
      0,
      roundMoney(latestSettlement ? latestSettlement.remaining_amount : original.remaining_amount)
    );
    if (currentRemaining <= 0) {
      const err = new Error('This payment has no remaining balance.');
      err.statusCode = 400;
      throw err;
    }

    const payNow =
      settle_amount !== undefined && settle_amount !== null
        ? roundMoney(settle_amount)
        : currentRemaining;

    if (payNow <= 0) {
      const err = new Error('Settlement amount must be greater than 0.');
      err.statusCode = 400;
      throw err;
    }

    if (payNow > currentRemaining) {
      const err = new Error('Settlement amount cannot exceed remaining_amount.');
      err.statusCode = 400;
      err.remaining_amount = currentRemaining;
      throw err;
    }

    const nextRemaining = Math.max(0, roundMoney(currentRemaining - payNow));
    const nextOriginalPaid = roundMoney(
      toNumber(original.paid_amount_snapshot ?? original.amount, 0) + payNow
    );

    let resolvedMemberId = original.member_id || null;
    let resolvedSubscriptionId = original.subscription_id || null;
    const receiptNo = await generateReceiptNo(Payment, 'STL', tx);
    const now = new Date();

    if (nextRemaining === 0 && original.payment_type === 'registration' && !resolvedSubscriptionId && Subscription) {
      const registration = parsePendingRegistrationData(
        original.pending_registration_data || input.pending_registration_data || input.registration_data
      );
      const memberName = normalizeEmptyToNull(registration.full_name || registration.member_name || input.full_name || input.member_name || original.member_name || original.guest_name);
      const memberPhone = normalizeEmptyToNull(registration.phone || registration.member_phone || input.phone || input.member_phone || original.phone);
      if ((!resolvedMemberId && !memberName) || (!resolvedMemberId && !memberPhone)) {
        const err = new Error('Pending registration data is incomplete; full_name and phone are required to complete registration.');
        err.statusCode = 400;
        throw err;
      }
      const linkedCodeNumber =
        Number(registration.linked_code_number) ||
        Number(String(original.receipt_no || '').match(/(\d+)$/)?.[1]) ||
        (await nextSharedSequenceNumber({ Member, Subscription, Payment }, tx));
      const subscriptionCode = generateCode('SUB', linkedCodeNumber);

      if (!resolvedMemberId && Member) {
        const memberCode = generateCode('MEM', linkedCodeNumber);
        const createdMember = await Member.create(
          {
            member_code: memberCode,
            full_name: memberName,
            phone: memberPhone,
            email: normalizeEmptyToNull(registration.email || input.email),
            image: normalizeEmptyToNull(registration.image),
            status: 'active',
            created_at: now,
            updated_at: now,
          },
          { transaction: tx }
        );
        resolvedMemberId = createdMember.member_id ?? createdMember.id;
      }

      const planNameClean = String(registration.plan_name_snapshot || original.item_name_snapshot || 'Membership Plan')
        .replace(/\s*\(Registration\)$/i, '')
        .trim();

      const matchedPlan = MembershipPlan
        ? registration.plan_id
          ? await MembershipPlan.findByPk(registration.plan_id, { transaction: tx })
          : planNameClean
            ? await MembershipPlan.findOne({ where: { name: planNameClean }, transaction: tx })
            : null
        : null;

      const durationMonths = Math.max(1, parseInt(registration.duration_months_snapshot || matchedPlan?.duration_months || 1, 10));
      const durationDays = Math.max(1, parseInt(registration.duration_days_snapshot || matchedPlan?.duration_days || durationMonths * 30, 10)) + Math.max(0, parseInt(registration.bonus_days_snapshot || 0, 10));
      const startDate = registration.start_date ? new Date(registration.start_date) : now;
      const endDate = registration.end_date ? new Date(registration.end_date) : new Date(startDate);
      if (!registration.end_date) endDate.setDate(endDate.getDate() + durationDays);

      const createdSub = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: resolvedMemberId,
          plan_id: matchedPlan ? matchedPlan.plan_id ?? matchedPlan.id : registration.plan_id,
          promotion_id: registration.promotion_id || null,
          billing_provider: registration.billing_provider || 'manual',
          plan_name_snapshot:
            matchedPlan?.name ||
            planNameClean ||
            'Membership Plan',
          duration_months_snapshot: durationMonths,
          final_amount_snapshot: toNumber(
            registration.final_amount_snapshot ?? original.base_amount_snapshot,
            nextOriginalPaid
          ),
          start_date: startDate,
          end_date: endDate,
          last_paid_date: now.toISOString().slice(0, 10),
          last_receipt_no: receiptNo,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );

      resolvedSubscriptionId = createdSub.subscription_id ?? createdSub.id;
      await original.update({ pending_registration_data: null }, { transaction: tx });
    }

    const settlementPayment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'STL',
        payment_type: original.payment_type,
        member_id: resolvedMemberId,
        subscription_id: resolvedSubscriptionId,
        daily_pass_id: original.daily_pass_id,
        settled_from_payment_id: original.payment_id,
        settled_from_receipt_no: original.receipt_no,
        item_name_snapshot: original.item_name_snapshot
          ? `${original.item_name_snapshot} (Settlement)`
          : 'Balance Settlement',
        promo_code_snapshot: original.promo_code_snapshot,
        base_amount_snapshot: payNow,
        discount_amount_snapshot: 0,
        paid_amount_snapshot: payNow,
        amount: payNow,
        remaining_amount: nextRemaining,
        currency: original.currency || 'MMK',
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: nextRemaining === 0 ? 'paid' : 'partial',
      },
      tx
    );

    await original.update(
      { member_id: resolvedMemberId, subscription_id: resolvedSubscriptionId },
      { transaction: tx }
    );

    await tx.commit();
    return {
      original_payment: serializePaymentRow(original),
      settlement_payment: serializePaymentRow(settlementPayment),
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function markReceiptPrintedService(identifier) {
  const payment = await Payment.findOne({
    where: {
      [Op.or]: [
        { payment_id: /^\d+$/.test(String(identifier)) ? Number(identifier) : -1 },
        { receipt_no: String(identifier) },
      ],
    },
  });

  if (!payment) {
    const err = new Error('Receipt / payment not found.');
    err.statusCode = 404;
    throw err;
  }

  const nextCount = toNumber(payment.print_count, 0) + 1;
  await payment.update({
    receipt_printed: 1,
    print_count: nextCount,
  });

  return serializePaymentRow(payment);
}

module.exports = {
  createPaymentRecord,
  checkoutDailyPassService,
  listPaymentsService,
  settlePartialPaymentService,
  markReceiptPrintedService,
};
