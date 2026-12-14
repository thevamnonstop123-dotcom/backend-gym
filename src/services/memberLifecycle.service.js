'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const {
  generateCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');

const {
  sequelize,
  Member,
  Subscription,
  Payment,
  MembershipPlan,
  Promotion,
} = db;

const DEFAULT_REGISTRATION_FEE = 10000;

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
  d.setDate(d.getDate() + Math.max(0, parseInt(days || 0, 10)));
  return d;
}

function resolvePlanRegistrationFee(plan, explicitFee) {
  if (explicitFee !== undefined && explicitFee !== null && explicitFee !== '') {
    return Math.max(0, roundMoney(explicitFee));
  }
  const planFee = plan?.registration_fee ?? plan?.register_fee;
  if (planFee !== undefined && planFee !== null && planFee !== '') {
    return Math.max(0, roundMoney(planFee));
  }
  return DEFAULT_REGISTRATION_FEE;
}

async function findPromotionForInput(input = {}, tx) {
  if (!Promotion) return null;

  if (input.promotion_id) {
    const byPk = await Promotion.findByPk(input.promotion_id, {
      transaction: tx,
    });
    if (byPk) return byPk;
  }

  const cleanCode = normalizeEmptyToNull(input.promo_code);
  if (cleanCode) {
    return Promotion.findOne({
      where: { code: cleanCode.toUpperCase(), status: 'active' },
      transaction: tx,
    });
  }

  return null;
}

function computePlanDatesAndPricing({
  plan,
  promotion,
  promoCode,
  startDate,
  registerFee = 0,
}) {
  const durationMonths = Math.max(
    1,
    parseInt(plan?.duration_months ?? plan?.months ?? 1, 10)
  );
  const durationDays = Math.max(
    1,
    parseInt(
      plan?.duration_days ?? plan?.days ?? durationMonths * 30,
      10
    )
  );

  const planPrice = Math.max(
    0,
    roundMoney(toNumber(plan?.price ?? plan?.base_price, 0))
  );
  const safeRegFee = Math.max(0, roundMoney(registerFee));

  let planDiscount = 0;
  let feeDiscount = 0;
  let bonusDays = 0;
  let promoCodeSnapshot = normalizeEmptyToNull(promoCode);
  let promotionId = null;

  if (promotion) {
    promotionId = promotion.promotion_id ?? promotion.id ?? null;
    promoCodeSnapshot = promotion.code || promoCodeSnapshot;

    const benefitType =
      promotion.benefit_type ||
      (promotion.discount_percent != null
        ? 'discount_percent'
        : 'discount_amount');

    if (
      benefitType === 'discount_percent' &&
      promotion.discount_percent != null
    ) {
      planDiscount = roundMoney(
        (planPrice * toNumber(promotion.discount_percent, 0)) / 100
      );
    } else if (benefitType === 'fee_discount') {
      const rawFeeOff =
        promotion.fee_discount != null
          ? toNumber(promotion.fee_discount, safeRegFee)
          : promotion.discount_amount != null
            ? toNumber(promotion.discount_amount, safeRegFee)
            : safeRegFee;
      feeDiscount = Math.min(safeRegFee, Math.max(0, roundMoney(rawFeeOff)));
    } else if (promotion.discount_amount != null) {
      planDiscount = roundMoney(toNumber(promotion.discount_amount, 0));
    } else if (promotion.discount_percent != null) {
      planDiscount = roundMoney(
        (planPrice * toNumber(promotion.discount_percent, 0)) / 100
      );
    }

    planDiscount = Math.min(planPrice, Math.max(0, planDiscount));

    if (
      benefitType !== 'fee_discount' &&
      safeRegFee > 0 &&
      promotion.fee_discount != null
    ) {
      feeDiscount = Math.min(
        safeRegFee,
        Math.max(0, roundMoney(toNumber(promotion.fee_discount, 0)))
      );
    }

    bonusDays = Math.max(0, parseInt(promotion.bonus_days || 0, 10));
  }

  const discountAmount = roundMoney(planDiscount + feeDiscount);
  const rawBase = roundMoney(planPrice + safeRegFee);
  const netTotal = Math.max(0, roundMoney(rawBase - discountAmount));

  const startedAt = startDate ? new Date(startDate) : new Date();
  const safeStart = Number.isNaN(startedAt.getTime()) ? new Date() : startedAt;
  const expiresAt = addDays(safeStart, durationDays + bonusDays);

  return {
    durationMonths,
    durationDays,
    bonusDays,
    planPrice,
    registerFee: safeRegFee,
    rawBase,
    discountAmount,
    netTotal,
    promotionId,
    promoCodeSnapshot,
    startedAt: safeStart,
    expiresAt,
  };
}

function resolvePaymentState({ netTotal, paidAmount, requestedStatus }) {
  const safeNet = Math.max(0, roundMoney(netTotal));
  const requestedPaid =
    paidAmount !== undefined && paidAmount !== null
      ? Math.max(0, roundMoney(paidAmount))
      : safeNet;

  if (requestedPaid > safeNet && safeNet > 0) {
    const err = new Error(
      `Paid amount (${requestedPaid}) cannot exceed net total amount (${safeNet}).`
    );
    err.statusCode = 400;
    throw err;
  }

  const effectivePaid =
    safeNet > 0 ? Math.min(safeNet, requestedPaid) : requestedPaid;
  const remainingAmount = Math.max(0, roundMoney(safeNet - effectivePaid));

  let status = 'paid';
  if (
    requestedStatus &&
    ['pending', 'partial', 'paid', 'failed', 'refunded'].includes(
      String(requestedStatus).toLowerCase()
    )
  ) {
    status = String(requestedStatus).toLowerCase();
  } else if (remainingAmount > 0 && effectivePaid > 0) {
    status = 'partial';
  } else if (remainingAmount > 0 && effectivePaid === 0) {
    status = 'pending';
  }

  return {
    effectivePaid,
    remainingAmount,
    status,
  };
}

async function registerMemberService(input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      full_name,
      phone,
      email,
      image,
      profile_image_url,
      plan_id,
      promo_code,
      register_fee,
      paid_amount,
      start_date,
      billing_mode,
      billing_provider,
      payment_method = 'cash',
      mobile_provider,
      reference_id,
      payment_proof_url,
      currency = 'MMK',
      payment_status,
    } = input;

    if (!normalizeEmptyToNull(full_name) || !normalizeEmptyToNull(phone)) {
      const err = new Error(
        'full_name and phone are required for member registration.'
      );
      err.statusCode = 400;
      throw err;
    }

    const plan =
      plan_id && MembershipPlan
        ? await MembershipPlan.findByPk(plan_id, { transaction: tx })
        : null;

    if (plan_id && !plan) {
      const err = new Error('Selected membership plan was not found.');
      err.statusCode = 404;
      throw err;
    }

    const promotion = await findPromotionForInput(input, tx);
    const cleanCode = normalizeEmptyToNull(promo_code);
    const effectiveRegisterFee = resolvePlanRegistrationFee(plan, register_fee);

    const pricing = computePlanDatesAndPricing({
      plan,
      promotion,
      promoCode: cleanCode,
      startDate: start_date,
      registerFee: effectiveRegisterFee,
    });

    const payState = resolvePaymentState({
      netTotal: pricing.netTotal,
      paidAmount: paid_amount,
      requestedStatus: payment_status,
    });

    const isFullPaid =
      payState.status === 'paid' && payState.remainingAmount <= 0;

    const sharedCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('REG', sharedCodeNumber);
    const now = new Date();
    const resolvedImage = normalizeEmptyToNull(image ?? profile_image_url);
    const planNameSnapshot =
      plan?.name || plan?.plan_name || 'Membership Plan';
    const resolvedProvider =
      billing_provider ||
      (billing_mode === 'auto_recurring' ? 'stripe' : 'manual');

    let member = null;
    let memberPk = null;
    let subscription = null;
    let subscriptionPk = null;

    const pendingRegistrationData = payState.remainingAmount > 0 && payState.status !== 'failed'
      ? {
          full_name: String(full_name).trim(),
          phone: String(phone).trim(),
          email: normalizeEmptyToNull(email),
          image: resolvedImage,
          plan_id: plan ? plan.plan_id ?? plan.id : null,
          promotion_id: pricing.promotionId,
          billing_provider: resolvedProvider,
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          duration_days_snapshot: pricing.durationDays,
          bonus_days_snapshot: pricing.bonusDays,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt.toISOString(),
          end_date: pricing.expiresAt.toISOString(),
          registration_fee_snapshot: pricing.registerFee,
          promo_code_snapshot: pricing.promoCodeSnapshot,
          linked_code_number: sharedCodeNumber,
        }
      : null;

    if (isFullPaid) {
      const memberCode = generateCode('MEM', sharedCodeNumber);
      member = await Member.create(
        {
          member_code: memberCode,
          full_name: String(full_name).trim(),
          phone: String(phone).trim(),
          email: normalizeEmptyToNull(email),
          image: resolvedImage,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );

      memberPk = member.member_id ?? member.id;
    }

    if (isFullPaid) {
      const subscriptionCode = generateCode('SUB', sharedCodeNumber);
      subscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: plan ? plan.plan_id ?? plan.id : null,
          promotion_id: pricing.promotionId,
          billing_provider: resolvedProvider,
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: now.toISOString().slice(0, 10),
          last_receipt_no: receiptNo,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );

      subscriptionPk = subscription.subscription_id ?? subscription.id;
    }

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'REG',
        payment_type: 'registration',
        member_id: memberPk,
        subscription_id: subscriptionPk,
          pending_registration_data: pendingRegistrationData,
        item_name_snapshot: `${planNameSnapshot} (Registration)`,
        promo_code_snapshot: pricing.promoCodeSnapshot,
        base_amount_snapshot: pricing.rawBase,
        discount_amount_snapshot: pricing.discountAmount,
        paid_amount_snapshot: payState.effectivePaid,
        amount: payState.effectivePaid,
        remaining_amount: payState.remainingAmount,
        currency,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: payState.status,
      },
      tx
    );

    if (promotion && pricing.promotionId && payState.status !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      member,
      subscription,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function renewMemberSubscriptionService(memberId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const member = await Member.findByPk(memberId, { transaction: tx });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }

    const memberPk = member.member_id ?? member.id;
    const latestSub = await Subscription.findOne({
      where: { member_id: memberPk },
      order: [
        ['end_date', 'DESC'],
        ['subscription_id', 'DESC'],
      ],
      transaction: tx,
    });

    const targetPlanId = input.plan_id ?? latestSub?.plan_id;
    const plan =
      targetPlanId && MembershipPlan
        ? await MembershipPlan.findByPk(targetPlanId, { transaction: tx })
        : null;

    if (targetPlanId && !plan) {
      const err = new Error('Membership plan for renewal not found.');
      err.statusCode = 404;
      throw err;
    }

    const promotion = await findPromotionForInput(input, tx);
    const cleanCode = normalizeEmptyToNull(input.promo_code);

    const currentEnd = latestSub?.end_date ? new Date(latestSub.end_date) : null;
    const defaultStart =
      currentEnd && !Number.isNaN(currentEnd.getTime()) && currentEnd > new Date()
        ? currentEnd
        : new Date();

    const pricing = computePlanDatesAndPricing({
      plan,
      promotion,
      promoCode: cleanCode,
      startDate: input.start_date || defaultStart,
      registerFee: 0,
    });

    const payState = resolvePaymentState({
      netTotal: pricing.netTotal,
      paidAmount: input.paid_amount,
      requestedStatus: input.payment_status,
    });

    const isFullPaid =
      payState.status === 'paid' && payState.remainingAmount <= 0;

    const renewalCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('RNW', renewalCodeNumber);
    const now = new Date();
    const planNameSnapshot =
      plan?.name ||
      plan?.plan_name ||
      latestSub?.plan_name_snapshot ||
      'Membership Renewal';

    let subscription = null;
    let subscriptionPk = null;

    if (isFullPaid) {
      const subscriptionCode = generateCode('SUB', renewalCodeNumber);

      subscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: plan ? plan.plan_id ?? plan.id : latestSub?.plan_id || null,
          promotion_id: pricing.promotionId,
          billing_provider: input.billing_provider || 'manual',
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: now.toISOString().slice(0, 10),
          last_receipt_no: receiptNo,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );

      subscriptionPk = subscription.subscription_id ?? subscription.id;

      if (member.status !== 'active') {
        await member.update(
          { status: 'active', updated_at: now },
          { transaction: tx }
        );
      }
    }

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'RNW',
        payment_type: 'membership',
        member_id: memberPk,
        subscription_id: subscriptionPk,
        item_name_snapshot: `${planNameSnapshot} (Renewal)`,
        promo_code_snapshot: pricing.promoCodeSnapshot,
        base_amount_snapshot: pricing.rawBase,
        discount_amount_snapshot: pricing.discountAmount,
        paid_amount_snapshot: payState.effectivePaid,
        amount: payState.effectivePaid,
        remaining_amount: payState.remainingAmount,
        currency: input.currency || 'MMK',
        payment_method: input.payment_method || 'cash',
        mobile_provider: input.mobile_provider,
        reference_id: input.reference_id,
        payment_proof_url: input.payment_proof_url,
        status: payState.status,
      },
      tx
    );

    if (promotion && pricing.promotionId && payState.status !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      member,
      previous_subscription: latestSub,
      subscription,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function switchMemberPlanService(memberId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const targetPlanId = input.new_plan_id ?? input.plan_id;
    const { promo_code, paid_amount, start_date } = input;

    if (!targetPlanId) {
      const err = new Error(
        'plan_id (or new_plan_id) is required to switch membership plan.'
      );
      err.statusCode = 400;
      throw err;
    }

    const member = await Member.findByPk(memberId, { transaction: tx });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }

    const newPlan = MembershipPlan
      ? await MembershipPlan.findByPk(targetPlanId, { transaction: tx })
      : null;

    if (!newPlan) {
      const err = new Error('Target membership plan not found.');
      err.statusCode = 404;
      throw err;
    }

    const memberPk = member.member_id ?? member.id;
    const currentSub = await Subscription.findOne({
      where: { member_id: memberPk, status: 'active' },
      order: [['subscription_id', 'DESC']],
      transaction: tx,
    });

    const promotion = await findPromotionForInput(input, tx);
    const cleanCode = normalizeEmptyToNull(promo_code);

    const pricing = computePlanDatesAndPricing({
      plan: newPlan,
      promotion,
      promoCode: cleanCode,
      startDate: start_date || new Date(),
      registerFee: 0,
    });

    const payState = resolvePaymentState({
      netTotal: pricing.netTotal,
      paidAmount: paid_amount,
      requestedStatus: input.payment_status,
    });

    const isFullPaid =
      payState.status === 'paid' && payState.remainingAmount <= 0;

    const switchCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('SWT', switchCodeNumber);
    const now = new Date();
    const planNameSnapshot =
      newPlan.name || newPlan.plan_name || 'Switched Membership Plan';

    let newSubscription = null;
    let newSubPk = null;

    if (isFullPaid) {
      const subscriptionCode = generateCode('SUB', switchCodeNumber);

      newSubscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: newPlan.plan_id ?? newPlan.id,
          promotion_id: pricing.promotionId,
          billing_provider: input.billing_provider || 'manual',
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: now.toISOString().slice(0, 10),
          last_receipt_no: receiptNo,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );

      newSubPk = newSubscription.subscription_id ?? newSubscription.id;

      if (currentSub) {
        await currentSub.update(
          {
            status: 'cancel',
            switched_to_subscription_id: newSubPk,
            updated_at: now,
          },
          { transaction: tx }
        );
      }
    }

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'SWT',
        payment_type: 'membership',
        member_id: memberPk,
        subscription_id: newSubPk,
        item_name_snapshot: `${planNameSnapshot} (Plan Switch)`,
        promo_code_snapshot: pricing.promoCodeSnapshot,
        base_amount_snapshot: pricing.rawBase,
        discount_amount_snapshot: pricing.discountAmount,
        paid_amount_snapshot: payState.effectivePaid,
        amount: payState.effectivePaid,
        remaining_amount: payState.remainingAmount,
        currency: input.currency || 'MMK',
        payment_method: input.payment_method || 'cash',
        mobile_provider: input.mobile_provider,
        reference_id: input.reference_id,
        payment_proof_url: input.payment_proof_url,
        status: payState.status,
      },
      tx
    );

    if (promotion && pricing.promotionId && payState.status !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      member,
      previous_subscription: currentSub,
      subscription: newSubscription,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function settleMemberBalanceService(memberId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      payment_id,
      settle_amount,
      payment_method = 'cash',
      mobile_provider,
      reference_id,
      payment_proof_url,
    } = input;

    const member = await Member.findByPk(memberId, { transaction: tx });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }

    const memberPk = member.member_id ?? member.id;
    const whereClause = { member_id: memberPk };
    if (payment_id) {
      whereClause.payment_id = payment_id;
    } else {
      whereClause.status = 'partial';
    }

    const original = await Payment.findOne({
      where: whereClause,
      order: [['payment_id', 'DESC']],
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!original) {
      const err = new Error(
        'No partial/pending payment record found for this member.'
      );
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
      const err = new Error('Selected payment has no remaining balance.');
      err.statusCode = 400;
      throw err;
    }

    const payNow =
      settle_amount !== undefined && settle_amount !== null
        ? roundMoney(settle_amount)
        : currentRemaining;

    if (payNow <= 0 || payNow > currentRemaining) {
      const err = new Error(
        'settle_amount must be greater than 0 and not exceed remaining_amount.'
      );
      err.statusCode = 400;
      err.remaining_amount = currentRemaining;
      throw err;
    }

    const nextRemaining = Math.max(0, roundMoney(currentRemaining - payNow));
    const nextOriginalPaid = roundMoney(
      toNumber(original.paid_amount_snapshot ?? original.amount, 0) + payNow
    );
    const settlementCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('STL', settlementCodeNumber);
    const now = new Date();

    let resolvedSubscriptionId = original.subscription_id || null;

    if (
      nextRemaining === 0 &&
      !resolvedSubscriptionId &&
      Subscription
    ) {
      const subscriptionCode = generateCode('SUB', settlementCodeNumber);
      const planNameClean = String(
        original.item_name_snapshot || 'Membership Plan'
      )
        .replace(/\s*\((Registration|Renewal|Plan Switch)\)$/i, '')
        .trim();

      const matchedPlan =
        MembershipPlan && planNameClean
          ? await MembershipPlan.findOne({
              where: { name: planNameClean },
              transaction: tx,
            })
          : null;

      const durationMonths = Math.max(
        1,
        parseInt(matchedPlan?.duration_months || 1, 10)
      );
      const durationDays = Math.max(
        1,
        parseInt(matchedPlan?.duration_days || durationMonths * 30, 10)
      );
      const endDate = addDays(now, durationDays);

      const createdSub = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: matchedPlan
            ? matchedPlan.plan_id ?? matchedPlan.id
            : null,
          billing_provider: 'manual',
          plan_name_snapshot:
            matchedPlan?.name ||
            planNameClean ||
            'Membership Plan',
          duration_months_snapshot: durationMonths,
          final_amount_snapshot: toNumber(
            original.base_amount_snapshot,
            nextOriginalPaid
          ),
          start_date: now,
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
    }

    await original.update(
      { subscription_id: resolvedSubscriptionId },
      { transaction: tx }
    );

    const settlementPayment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'STL',
        payment_type: original.payment_type,
        member_id: memberPk,
        subscription_id: resolvedSubscriptionId,
        daily_pass_id: original.daily_pass_id,
        settled_from_payment_id: original.payment_id,
        settled_from_receipt_no: original.receipt_no,
        item_name_snapshot: original.item_name_snapshot
          ? `${original.item_name_snapshot} (Settlement)`
          : 'Balance Settlement',
        promo_code_snapshot: original.promo_code_snapshot,
        base_amount_snapshot: currentRemaining,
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

    await tx.commit();
    return {
      member,
      original_payment: original,
      settlement_payment: settlementPayment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  registerMemberService,
  renewMemberSubscriptionService,
  switchMemberPlanService,
  settleMemberBalanceService,
};
