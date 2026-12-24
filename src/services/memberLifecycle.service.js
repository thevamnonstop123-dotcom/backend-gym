'use strict';
const { Op } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const membershipSettingsService = require('./membershipSettings.service');
const { markSafeApplicationError } = require('../utils/safe-error-log');
const {
  generateCode,
  generateSubscriptionCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');
const { toMyanmarDateOnly } = require('../utils/dateTime');
const {
  sequelize,
  Member,
  Subscription,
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
function roundUpTo100(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.ceil(num / 100) * 100;
}
function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}
function resolveActor(input = {}, actor = null) {
  if (actor && typeof actor === 'object') return actor;
  if (input && typeof input.actor === 'object' && input.actor) {
    return input.actor;
  }
  if (
    input &&
    (input.created_by_user_id || input.created_by_name || input.created_by_role)
  ) {
    return {
      user_id: input.created_by_user_id ?? null,
      name: input.created_by_name ?? null,
      role: input.created_by_role ?? null,
    };
  }
  return null;
}
function parseJsonObjectSafe(raw) {
  let current = raw;
  for (let i = 0; i < 3; i += 1) {
    if (!current) return null;
    if (typeof current === 'object') return current;
    if (typeof current === 'string') {
      try {
        current = JSON.parse(current);
      } catch {
        return null;
      }
    } else {
      return null;
    }
  }
  return current && typeof current === 'object' ? current : null;
}
function safeDateOnly(raw) {
  if (!raw) return null;
  const match = String(raw).trim().match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return toMyanmarDateOnly(d);
}
function addDays(baseDate, days) {
  const d = new Date(baseDate);
  if (Number.isNaN(d.getTime())) return new Date();
  d.setUTCDate(d.getUTCDate() + Math.max(0, parseInt(days || 0, 10)));
  return d;
}
function addInclusiveDays(baseDate, totalDays) {
  const safeDays = Math.max(1, parseInt(totalDays || 1, 10));
  return addDays(baseDate, safeDays);
}
function parseRenewalHistory(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}
function buildRenewalHistoryEntry({
  previousStartDate,
  previousEndDate,
  newStartDate,
  newEndDate,
  durationMonths,
  receiptNo,
  amount,
  paymentMethod,
  now = new Date(),
}) {
  return {
    renewed_at: now.toISOString(),
    paid_date: toMyanmarDateOnly(now),
    payment_method: normalizeEmptyToNull(paymentMethod) || 'cash',
    receipt_no: receiptNo || '',
    amount: roundMoney(amount),
    previous_start_date: safeDateOnly(previousStartDate),
    previous_end_date: safeDateOnly(previousEndDate),
    new_start_date: safeDateOnly(newStartDate),
    new_end_date: safeDateOnly(newEndDate),
    duration_months: Math.max(1, parseInt(durationMonths || 1, 10)),
  };
}
function resolveRenewalDates({
  targetSub,
  inputStartDate,
  durationDays,
  bonusDays,
  now = new Date(),
}) {
  const totalDays = Math.max(
    1,
    Math.max(0, parseInt(durationDays || 0, 10)) +
      Math.max(0, parseInt(bonusDays || 0, 10))
  );
  const todayDateOnly = toMyanmarDateOnly(now);
  const currentStart = targetSub?.start_date
    ? new Date(targetSub.start_date)
    : null;
  const currentEnd = targetSub?.end_date ? new Date(targetSub.end_date) : null;
  const hasValidCurrentStart =
    currentStart && !Number.isNaN(currentStart.getTime());
  const hasValidCurrentEnd = currentEnd && !Number.isNaN(currentEnd.getTime());
  const currentEndDateOnly = hasValidCurrentEnd
    ? toMyanmarDateOnly(currentEnd)
    : null;
  const isAlreadyExpired = currentEndDateOnly
    ? todayDateOnly > currentEndDateOnly
    : true;
  if (!isAlreadyExpired && hasValidCurrentStart && hasValidCurrentEnd) {
    const nextStart = addDays(currentEnd, 1);
    return {
      isAlreadyExpired: false,
      startedAt: currentStart,
      renewalStartDate: nextStart,
      expiresAt: addInclusiveDays(nextStart, totalDays),
    };
  }
  if (inputStartDate) {
    const customStart = new Date(inputStartDate);
    const safeStart = Number.isNaN(customStart.getTime()) ? now : customStart;
    return {
      isAlreadyExpired,
      startedAt: safeStart,
      renewalStartDate: safeStart,
      expiresAt: addInclusiveDays(safeStart, totalDays),
    };
  }
  const nextStart = hasValidCurrentEnd ? addDays(currentEnd, 1) : now;
  return {
    isAlreadyExpired: true,
    startedAt: nextStart,
    renewalStartDate: nextStart,
    expiresAt: addInclusiveDays(nextStart, totalDays),
  };
}
async function findPromotionForInput(input = {}, tx, effectiveAt = new Date()) {
  if (!Promotion) return null;
  const promotionId = normalizeEmptyToNull(input.promotion_id);
  const cleanCode = normalizeEmptyToNull(input.promo_code);
  if (!promotionId && !cleanCode) return null;
  const queryOptions = tx
    ? { transaction: tx, lock: tx.LOCK.UPDATE }
    : {};
  const promotion = promotionId
    ? await Promotion.findByPk(promotionId, queryOptions)
    : await Promotion.findOne({
        where: { code: cleanCode.toUpperCase() },
        ...queryOptions,
      });
  if (!promotion) {
    const err = new Error('Selected promotion was not found.');
    err.statusCode = promotionId ? 404 : 400;
    throw err;
  }
  if (promotion.status !== 'active') {
    const err = new Error('Selected promotion is not active.');
    err.statusCode = 400;
    throw err;
  }
  const effectiveDate =
    safeDateOnly(effectiveAt) || toMyanmarDateOnly(new Date());
  const startDate = safeDateOnly(promotion.start_date);
  const endDate = safeDateOnly(promotion.end_date);
  if (
    (startDate && effectiveDate < startDate) ||
    (endDate && effectiveDate > endDate)
  ) {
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
  return promotion;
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
  const durationDays = durationMonths * 30;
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
  const expiresAt = addInclusiveDays(safeStart, durationDays + bonusDays);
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
  const requested = String(requestedStatus || '').toLowerCase();
  let status = 'paid';
  if (requested === 'failed' || requested === 'refunded') {
    status = requested;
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
// ၃ ပုံ ၁ ပုံ တွက်တဲ့နေရာမှာ registration fee မပါအောင် ဖယ်ပေးတဲ့ helper
function getSubPlanOnlyPaidAmount({ currentSub, latestSubPayment }) {
  const paymentPlanAmount = latestSubPayment?.base_amount_snapshot;
  const paymentDiscount = latestSubPayment?.discount_amount_snapshot;
  const hasPaymentPlanAmount =
    paymentPlanAmount !== undefined && paymentPlanAmount !== null;
  const rawPaid = hasPaymentPlanAmount
    ? Math.max(
        0,
        roundMoney(
          toNumber(paymentPlanAmount, 0) - toNumber(paymentDiscount, 0)
        )
      )
    : toNumber(
        latestSubPayment?.paid_amount_snapshot ??
          latestSubPayment?.amount ??
          currentSub?.final_amount_snapshot,
        0
      );
  const regFee = Math.max(
    0,
    roundMoney(
      currentSub?.registration_fee_snapshot ??
        currentSub?.register_fee_snapshot ??
        0
    )
  );
  return Math.max(0, roundMoney(rawPaid - regFee));
}
function computeSwitchCredit({
  currentSub,
  currentSubPaidAmount,
  existingCreditBalance = 0,
  now = new Date(),
}) {
  const safeExistingCredit = Math.max(0, roundMoney(existingCreditBalance));
  const safeOldPaid = Math.max(0, roundMoney(currentSubPaidAmount));
  if (!currentSub || !currentSub.start_date || safeOldPaid <= 0) {
    return {
      eligible: false,
      totalDays: 0,
      elapsedDays: 0,
      earnedCredit: 0,
      availableCredit: safeExistingCredit,
    };
  }
  const startDateOnly = safeDateOnly(currentSub.start_date);
  const todayDateOnly = toMyanmarDateOnly(now);
  const startMs = startDateOnly ? Date.parse(`${startDateOnly}T00:00:00Z`) : NaN;
  const todayMs = todayDateOnly ? Date.parse(`${todayDateOnly}T00:00:00Z`) : NaN;
  const elapsedDays =
    Number.isFinite(startMs) && Number.isFinite(todayMs)
      ? Math.max(0, Math.floor((todayMs - startMs) / 86400000))
      : 0;
  const durationMonths = Math.max(
    1,
    parseInt(currentSub.duration_months_snapshot || 1, 10)
  );
  const baseDays = Math.max(
    1,
    parseInt(currentSub.duration_days_snapshot || durationMonths * 30, 10)
  );
  const bonusDays = Math.max(0, parseInt(currentSub.bonus_days || 0, 10));
  const totalDays = baseDays + bonusDays;
  const eligible = elapsedDays <= totalDays / 2;
  const earnedCredit = eligible ? Math.round(safeOldPaid / 3) : 0;
  const availableCredit = roundMoney(safeExistingCredit + earnedCredit);
  return {
    eligible,
    totalDays,
    elapsedDays,
    earnedCredit,
    availableCredit,
  };
}
async function computeSwitchPreviewData(memberId, input = {}, tx = null) {
  const targetPlanId = input.new_plan_id ?? input.plan_id;
  const { promo_code, start_date } = input;
  if (!targetPlanId) {
    const err = new Error(
      'plan_id (or new_plan_id) is required to switch membership plan.'
    );
    err.statusCode = 400;
    throw err;
  }
  const memberOpts = tx ? { transaction: tx, lock: tx.LOCK.UPDATE } : {};
  const member = await Member.findByPk(memberId, memberOpts);
  if (!member) {
    const err = new Error('Member not found.');
    err.statusCode = 404;
    throw err;
  }
  const planOpts = tx ? { transaction: tx } : {};
  const newPlan = MembershipPlan
    ? await MembershipPlan.findByPk(targetPlanId, planOpts)
    : null;
  if (!newPlan) {
    const err = new Error('Target membership plan not found.');
    err.statusCode = 404;
    throw err;
  }
  const memberPk = member.member_id ?? member.id;
  let currentSub = await Subscription.findOne({
    where: { member_id: memberPk, status: 'active' },
    order: [['subscription_id', 'DESC']],
    ...memberOpts,
  });
  if (!currentSub) {
    currentSub = await Subscription.findOne({
      where: {
        member_id: memberPk,
        status: { [Op.in]: ['cancel', 'cancelled'] },
      },
      order: [['subscription_id', 'DESC']],
      ...memberOpts,
    });
  }
  const now = new Date();
  const parsedSwitchStart = start_date ? new Date(start_date) : now;
  const safeSwitchStart = Number.isNaN(parsedSwitchStart.getTime())
    ? now
    : parsedSwitchStart;
  const promotion = await findPromotionForInput(input, tx, safeSwitchStart);
  const cleanCode = normalizeEmptyToNull(promo_code);
  const pricing = computePlanDatesAndPricing({
    plan: newPlan,
    promotion,
    promoCode: cleanCode,
    startDate: safeSwitchStart,
    registerFee: 0,
  });
  let latestSubPayment = null;
  if (currentSub) {
    const currentSubPk = currentSub.subscription_id ?? currentSub.id;
    latestSubPayment = await Payment.findOne({
      where: {
        member_id: memberPk,
        subscription_id: currentSubPk,
        // Settlement rows contain only the installment amount. For a plan
        // switch, use the subscription's original payment receipt as the
        // credit basis instead of treating its latest settlement as the plan.
        settled_from_payment_id: null,
        status: { [Op.in]: ['paid', 'partial'] },
      },
      order: [['payment_id', 'DESC']],
      ...planOpts,
    });
  }
  const oldPaidAmount = currentSub
    ? getSubPlanOnlyPaidAmount({ currentSub, latestSubPayment })
    : 0;
  const existingCredit = Math.max(0, roundMoney(member.credit_balance ?? 0));
  const creditCalc = computeSwitchCredit({
    currentSub,
    currentSubPaidAmount: oldPaidAmount,
    existingCreditBalance: existingCredit,
    now,
  });
  // Plan switches use 100 MMK cash increments. Round available switch credit
  // first, then derive payable from the same applied amount so both figures
  // reconcile with the plan price.
  const availableCredit = roundUpTo100(creditCalc.availableCredit);
  const appliedCredit = Math.min(availableCredit, pricing.netTotal);
  const remainingCredit = Math.max(
    0,
    roundMoney(availableCredit - appliedCredit)
  );
  const rawPayableAfterCredit = Math.max(
    0,
    roundMoney(
      pricing.netTotal -
        Math.min(creditCalc.availableCredit, pricing.netTotal)
    )
  );
  const payableAfterCredit = Math.max(
    0,
    roundMoney(pricing.netTotal - appliedCredit)
  );
  return {
    member,
    newPlan,
    memberPk,
    currentSub,
    promotion,
    pricing,
    now,
    credit: {
      eligible: creditCalc.eligible,
      elapsed_days: creditCalc.elapsedDays,
      total_days: creditCalc.totalDays,
      existing_credit: existingCredit,
      earned_credit: creditCalc.earnedCredit,
      available_credit: availableCredit,
      applied_credit: appliedCredit,
      remaining_credit: remainingCredit,
    },
    raw_payable_after_credit: rawPayableAfterCredit,
    payable_after_credit: payableAfterCredit,
  };
}
async function previewSwitchMemberPlanService(memberId, input = {}) {
  const preview = await computeSwitchPreviewData(memberId, input, null);
  return {
    pricing: preview.pricing,
    credit: preview.credit,
    raw_payable_after_credit: preview.raw_payable_after_credit,
    payable_after_credit: preview.payable_after_credit,
  };
}
async function registerMemberService(input = {}, actor = null) {
  const resolvedActor = resolveActor(input, actor);
  const registeredAt = new Date();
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
      paid_amount,
      billing_mode,
      billing_provider,
      payment_method = 'cash',
      mobile_provider = input.mobileProvider,
      reference_id,
      payment_proof_url,
      payment_status,
    } = input;
    if (!normalizeEmptyToNull(full_name) || !normalizeEmptyToNull(phone)) {
      const err = new Error(
        'full_name and phone are required for member registration.'
      );
      err.statusCode = 400;
      throw err;
    }
    if (!plan_id) {
      const err = new Error('plan_id is required for member registration.');
      err.statusCode = 400;
      throw err;
    }
    const plan =
      plan_id && MembershipPlan
        ? await MembershipPlan.findByPk(plan_id, {
            transaction: tx,
            lock: tx.LOCK.UPDATE,
          })
        : null;
    if (plan_id && !plan) {
      const err = new Error('Selected membership plan was not found.');
      err.statusCode = 404;
      throw err;
    }
    if (plan && plan.status !== 'active') {
      const err = new Error('Selected membership plan is not active.');
      err.statusCode = 400;
      throw err;
    }
    const registrationFee = await membershipSettingsService.getRegistrationFee({
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    const promotion = await findPromotionForInput(input, tx, registeredAt);
    const cleanCode = normalizeEmptyToNull(promo_code);
    const effectiveRegisterFee = roundMoney(registrationFee);
    const pricing = computePlanDatesAndPricing({
      plan,
      promotion,
      promoCode: cleanCode,
      startDate: registeredAt,
      registerFee: effectiveRegisterFee,
    });
    if (paid_amount !== undefined && paid_amount !== null) {
      const isNumericInput =
        typeof paid_amount === 'number' ||
        (typeof paid_amount === 'string' && paid_amount.trim() !== '');
      const amount = isNumericInput ? Number(paid_amount) : NaN;
      if (!Number.isFinite(amount) || amount < 0 || amount > pricing.netTotal) {
        const err = new Error('paid_amount must be a valid amount between zero and the required total.');
        err.status = 400;
        err.statusCode = 400;
        err.code = 'VALIDATION_ERROR';
        throw markSafeApplicationError(err);
      }
    }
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
    const now = registeredAt;
    const resolvedImage = normalizeEmptyToNull(image ?? profile_image_url);
    const planNameSnapshot = plan?.name || plan?.plan_name || 'Membership Plan';
    const resolvedProvider =
      billing_provider ||
      (billing_mode === 'auto_recurring' ? 'stripe' : 'manual');
    let member = null;
    let memberPk = null;
    let subscription = null;
    let subscriptionPk = null;
    const pendingRegistrationData =
      payState.remainingAmount > 0 && payState.status !== 'failed'
        ? {
            register_code: receiptNo,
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
            base_price_snapshot: pricing.planPrice,
            registration_fee_snapshot: pricing.registerFee,
            discount_amount_snapshot: pricing.discountAmount,
            bonus_days_snapshot: pricing.bonusDays,
            final_amount_snapshot: pricing.netTotal,
            start_date: pricing.startedAt.toISOString(),
            end_date: pricing.expiresAt.toISOString(),
            promo_code_snapshot: pricing.promoCodeSnapshot,
          }
        : null;
    const cleanFullName = String(full_name).trim();
    const cleanPhone = String(phone).trim();
    const cleanEmail = normalizeEmptyToNull(email);
    if (isFullPaid) {
      const orConditions = [{ phone: cleanPhone }];
      if (cleanEmail) {
        orConditions.push({ email: cleanEmail });
      }
      const existingMember = await Member.findOne({
        where: { [Op.or]: orConditions },
        transaction: tx,
      });
      if (existingMember) {
        const err = new Error(
          `Existing member found (${existingMember.member_code} - ${existingMember.full_name}). Use Plan Switch or Renewal instead of creating a duplicate member.`
        );
        err.statusCode = 409;
        throw err;
      }
      const memberCode = generateCode('MEM', sharedCodeNumber);
      member = await Member.create(
        {
          member_code: memberCode,
          full_name: cleanFullName,
          phone: cleanPhone,
          email: cleanEmail,
          image: resolvedImage,
          status: 'active',
          created_at: now,
          updated_at: now,
        },
        { transaction: tx }
      );
      memberPk = member.member_id ?? member.id;
      const subscriptionCode = await generateSubscriptionCode(Subscription, tx);
      subscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: plan ? plan.plan_id ?? plan.id : null,
          promotion_id: pricing.promotionId,
          billing_provider: resolvedProvider,
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          base_price_snapshot: pricing.planPrice,
          registration_fee_snapshot: pricing.registerFee,
          promo_code_snapshot: pricing.promoCodeSnapshot,
          discount_amount_snapshot: pricing.discountAmount,
          final_amount_snapshot: pricing.netTotal,
          bonus_days: pricing.bonusDays,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: toMyanmarDateOnly(now),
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
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: payState.status,
      },
      tx,
      resolvedActor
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
async function renewMemberSubscriptionService(memberId, input = {}, actor = null) {
  const resolvedActor = resolveActor(input, actor);
  const tx = await sequelize.transaction();
  try {
    const member = await Member.findByPk(memberId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }
    const memberPk = member.member_id ?? member.id;
    const requestedSubId = normalizeEmptyToNull(input.subscription_id);
    const numericSubId =
      requestedSubId && /^\d+$/.test(requestedSubId)
        ? Number(requestedSubId)
        : requestedSubId;
    const targetSub =
      (requestedSubId
        ? await Subscription.findOne({
            where: {
              member_id: memberPk,
              subscription_id: numericSubId,
            },
            transaction: tx,
            lock: tx.LOCK.UPDATE,
          })
        : null) ||
      (await Subscription.findOne({
        where: { member_id: memberPk },
        order: [
          ['end_date', 'DESC'],
          ['subscription_id', 'DESC'],
        ],
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      }));
    if (targetSub && Payment) {
      const targetSubPk = targetSub.subscription_id ?? targetSub.id;
      const openPartial = await Payment.findOne({
        where: {
          member_id: memberPk,
          subscription_id: targetSubPk,
          status: 'partial',
          remaining_amount: { [Op.gt]: 0 },
        },
        order: [['payment_id', 'DESC']],
        transaction: tx,
      });
      if (openPartial) {
        const err = new Error(
          `Please settle the remaining balance (${roundMoney(openPartial.remaining_amount)} MMK) on ${openPartial.receipt_no} before renewing again.`
        );
        err.statusCode = 409;
        throw err;
      }
    }
    const targetPlanId = input.plan_id ?? targetSub?.plan_id;
    const plan =
      targetPlanId && MembershipPlan
        ? await MembershipPlan.findByPk(targetPlanId, { transaction: tx })
        : null;
    if (targetPlanId && !plan) {
      const err = new Error('Membership plan for renewal not found.');
      err.statusCode = 404;
      throw err;
    }
    const now = new Date();
    const previousRenewalHistory = parseRenewalHistory(
      targetSub?.renewal_history
    );
    const previousPeriodStart = targetSub?.start_date ?? null;
    const previousPeriodEnd = targetSub?.end_date ?? null;
    const promotion = await findPromotionForInput(
      input,
      tx,
      input.start_date || now
    );
    const cleanCode = normalizeEmptyToNull(input.promo_code);
    const basePricing = computePlanDatesAndPricing({
      plan,
      promotion,
      promoCode: cleanCode,
      startDate: input.start_date || now,
      registerFee: 0,
    });
    const resolvedDates = resolveRenewalDates({
      targetSub,
      inputStartDate: input.start_date,
      durationDays: basePricing.durationDays,
      bonusDays: basePricing.bonusDays,
      now,
    });
    const pricing = {
      ...basePricing,
      startedAt: resolvedDates.startedAt,
      expiresAt: resolvedDates.expiresAt,
    };
    // Renewal မှာလည်း ရှိပြီးသား member.credit_balance ကို နှုတ်ပြီး ကျန်တာကို ပြန်သိမ်းမယ်
    const existingCredit = Math.max(0, roundMoney(member.credit_balance ?? 0));
    const appliedCredit = Math.min(existingCredit, pricing.netTotal);
    const remainingCredit = Math.max(0, roundMoney(existingCredit - appliedCredit));
    const payableAfterCredit = roundUpTo100(
      Math.max(0, roundMoney(pricing.netTotal - appliedCredit))
    );
    const payState = resolvePaymentState({
      netTotal: payableAfterCredit,
      paidAmount: input.paid_amount,
      requestedStatus: input.payment_status,
    });
    const isFullPaid =
      payState.status === 'paid' && payState.remainingAmount <= 0;
    const renewalCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptPrefix = 'REG';
    const receiptNo = generateCode(receiptPrefix, renewalCodeNumber);
    const planNameSnapshot =
      plan?.name ||
      plan?.plan_name ||
      targetSub?.plan_name_snapshot ||
      'Membership Renewal';
    const renewalHistoryEntry =
      targetSub && isFullPaid
        ? buildRenewalHistoryEntry({
            previousStartDate: previousPeriodStart,
            previousEndDate: previousPeriodEnd,
            newStartDate:
              resolvedDates.renewalStartDate || resolvedDates.startedAt,
            newEndDate: pricing.expiresAt,
            durationMonths: pricing.durationMonths,
            receiptNo,
            amount: payState.effectivePaid,
            paymentMethod: input.payment_method || 'cash',
            now,
          })
        : null;
    let subscription = null;
    let subscriptionPk = null;
    if (targetSub) {
      if (isFullPaid) {
        await targetSub.update(
          {
            plan_id: plan ? plan.plan_id ?? plan.id : targetSub.plan_id ?? null,
            promotion_id: pricing.promotionId,
            billing_provider:
              input.billing_provider || targetSub.billing_provider || 'manual',
            plan_name_snapshot: planNameSnapshot,
            duration_months_snapshot: pricing.durationMonths,
            registration_fee_snapshot: 0,
            promo_code_snapshot: pricing.promoCodeSnapshot,
            discount_amount_snapshot: pricing.discountAmount,
            bonus_days: pricing.bonusDays,
            final_amount_snapshot: pricing.netTotal,
            start_date: pricing.startedAt,
            end_date: pricing.expiresAt,
            last_paid_date: toMyanmarDateOnly(now),
            last_receipt_no: receiptNo,
            renewal_history: [renewalHistoryEntry, ...previousRenewalHistory],
            status: 'active',
            updated_at: now,
          },
          { transaction: tx }
        );
        if (member.status !== 'active') {
          await member.update(
            { status: 'active', updated_at: now },
            { transaction: tx }
          );
        }
      } else {
        await targetSub.update(
          {
            last_receipt_no: receiptNo,
            updated_at: now,
          },
          { transaction: tx }
        );
      }
      subscription = targetSub;
      subscriptionPk = targetSub.subscription_id ?? targetSub.id;
    } else if (isFullPaid) {
      const subscriptionCode = await generateSubscriptionCode(Subscription, tx);
      subscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: plan ? plan.plan_id ?? plan.id : null,
          promotion_id: pricing.promotionId,
          billing_provider: input.billing_provider || 'manual',
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          registration_fee_snapshot: 0,
          promo_code_snapshot: pricing.promoCodeSnapshot,
          discount_amount_snapshot: pricing.discountAmount,
          bonus_days: pricing.bonusDays,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: toMyanmarDateOnly(now),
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
    if (payState.status !== 'failed' && appliedCredit > 0) {
      await member.update(
        { credit_balance: remainingCredit, updated_at: now },
        { transaction: tx }
      );
    }
    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix,
        payment_type: 'membership',
        member_id: memberPk,
        subscription_id: subscriptionPk,
        item_name_snapshot: `${planNameSnapshot} (Renewal)`,
        promo_code_snapshot: pricing.promoCodeSnapshot,
        base_amount_snapshot: pricing.rawBase,
        discount_amount_snapshot: roundMoney(pricing.discountAmount + appliedCredit),
        paid_amount_snapshot: payState.effectivePaid,
        amount: payState.effectivePaid,
        remaining_amount: payState.remainingAmount,
        payment_method: input.payment_method || 'cash',
        mobile_provider: input.mobile_provider ?? input.mobileProvider,
        reference_id: input.reference_id,
        payment_proof_url: input.payment_proof_url,
        status: payState.status,
      },
      tx,
      resolvedActor
    );
    if (promotion && pricing.promotionId && payState.status !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }
    await tx.commit();
    return {
      member,
      previous_subscription: targetSub,
      subscription,
      payment,
      credit: {
        existing_credit: existingCredit,
        applied_credit: appliedCredit,
        remaining_credit: remainingCredit,
        payable_after_credit: payableAfterCredit,
      },
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
async function switchMemberPlanService(memberId, input = {}, actor = null) {
  const resolvedActor = resolveActor(input, actor);
  const tx = await sequelize.transaction();
  try {
    const { paid_amount } = input;
    const preview = await computeSwitchPreviewData(memberId, input, tx);
    const {
      member,
      newPlan,
      memberPk,
      currentSub,
      promotion,
      pricing,
      now,
      credit: creditSnapshot,
      payable_after_credit: payableAfterCredit,
    } = preview;
    const payState = resolvePaymentState({
      netTotal: payableAfterCredit,
      paidAmount: paid_amount,
      requestedStatus: input.payment_status,
    });
    const isFullPaid =
      payState.status === 'paid' && payState.remainingAmount <= 0;
    const switchCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('REG', switchCodeNumber);
    const planNameSnapshot =
      newPlan.name || newPlan.plan_name || 'Switched Membership Plan';
    let newSubscription = null;
    let newSubPk = null;
    if (isFullPaid) {
      const subscriptionCode = await generateSubscriptionCode(Subscription, tx);
      newSubscription = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: memberPk,
          plan_id: newPlan.plan_id ?? newPlan.id,
          promotion_id: pricing.promotionId,
          billing_provider: input.billing_provider || 'manual',
          plan_name_snapshot: planNameSnapshot,
          duration_months_snapshot: pricing.durationMonths,
          base_price_snapshot: pricing.planPrice,
          registration_fee_snapshot: 0,
          promo_code_snapshot: pricing.promoCodeSnapshot,
          discount_amount_snapshot: pricing.discountAmount,
          bonus_days: pricing.bonusDays,
          final_amount_snapshot: pricing.netTotal,
          start_date: pricing.startedAt,
          end_date: pricing.expiresAt,
          last_paid_date: toMyanmarDateOnly(now),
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
            status: 'switched',
            switched_to_subscription_id: newSubPk,
            updated_at: now,
          },
          { transaction: tx }
        );
      }
    }
    const pendingSwitchData =
      !isFullPaid && payState.status !== 'failed'
        ? {
            mode: 'plan_switch',
            switch_from_subscription_id: currentSub
              ? currentSub.subscription_id ?? currentSub.id
              : null,
            plan_id: newPlan.plan_id ?? newPlan.id,
            plan_name_snapshot: planNameSnapshot,
            duration_months_snapshot: pricing.durationMonths,
            duration_days_snapshot: pricing.durationDays,
            base_price_snapshot: pricing.planPrice,
            discount_amount_snapshot: pricing.discountAmount,
            bonus_days_snapshot: pricing.bonusDays,
            final_amount_snapshot: pricing.netTotal,
            payable_after_credit: payableAfterCredit,
            credit_snapshot: creditSnapshot,
            promotion_id: pricing.promotionId,
            promo_code_snapshot: pricing.promoCodeSnapshot,
          }
        : null;
    if (payState.status !== 'failed') {
      await member.update(
        { credit_balance: creditSnapshot.remaining_credit, updated_at: now },
        { transaction: tx }
      );
    }
    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'REG',
        payment_type: 'membership',
        member_id: memberPk,
        subscription_id: newSubPk,
        pending_registration_data: pendingSwitchData,
        item_name_snapshot: `${planNameSnapshot} (Plan Switch)`,
        promo_code_snapshot: pricing.promoCodeSnapshot,
        base_amount_snapshot: pricing.rawBase,
        discount_amount_snapshot: pricing.discountAmount,
        paid_amount_snapshot: payState.effectivePaid,
        amount: payState.effectivePaid,
        remaining_amount: payState.remainingAmount,
        payment_method: input.payment_method || 'cash',
        mobile_provider: input.mobile_provider ?? input.mobileProvider,
        reference_id: input.reference_id,
        payment_proof_url: input.payment_proof_url,
        status: payState.status,
      },
      tx,
      resolvedActor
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
      credit: creditSnapshot,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
async function settleMemberBalanceService(memberId, input = {}, actor = null) {
  const resolvedActor = resolveActor(input, actor);
  const tx = await sequelize.transaction();
  try {
    const {
      payment_id,
      settle_amount,
      payment_method = 'cash',
      mobile_provider = input.mobileProvider,
      reference_id,
      payment_proof_url,
    } = input;
    let original = null;
    if (payment_id) {
      original = await Payment.findByPk(payment_id, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    } else if (memberId) {
      original = await Payment.findOne({
        where: { member_id: memberId, status: 'partial' },
        order: [['payment_id', 'DESC']],
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    }
    if (!original) {
      const err = new Error(
        'No partial/pending payment record found for this member.'
      );
      err.statusCode = 404;
      throw err;
    }
    const effectiveMemberId = memberId || original.member_id || null;
    const pendingData = parseJsonObjectSafe(
      original.pending_registration_data ??
        original.pendingRegistration ??
        original.pending_registration_data_json ??
        input.pending_registration_data ??
        input.registration_data
    );
    const now = new Date();
    let member = null;
    let memberPk = null;
    if (effectiveMemberId) {
      member = await Member.findByPk(effectiveMemberId, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!member) {
        const err = new Error('Member not found.');
        err.statusCode = 404;
        throw err;
      }
      memberPk = member.member_id ?? member.id;
    } else {
      const cleanName = normalizeEmptyToNull(
        pendingData?.full_name ||
          pendingData?.member_name ||
          input.full_name ||
          input.member_name
      );
      const cleanPhone = normalizeEmptyToNull(
        pendingData?.phone ||
          pendingData?.member_phone ||
          input.phone ||
          input.member_phone
      );
      const cleanEmail = normalizeEmptyToNull(pendingData?.email || input.email);
      if (!cleanName || !cleanPhone) {
        const err = new Error(
          'Pending registration data is incomplete; full_name and phone are required.'
        );
        err.statusCode = 400;
        throw err;
      }
      const orConditions = [{ phone: cleanPhone }];
      if (cleanEmail) {
        orConditions.push({ email: cleanEmail });
      }
      member = await Member.findOne({
        where: { [Op.or]: orConditions },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!member) {
        const sharedSeq = await nextSharedSequenceNumber(
          { Member, Subscription, Payment },
          tx
        );
        const memberCode =
          normalizeEmptyToNull(pendingData?.member_code) ||
          generateCode('MEM', sharedSeq);
        member = await Member.create(
          {
            member_code: memberCode,
            full_name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            image: normalizeEmptyToNull(pendingData?.image),
            status: 'active',
            created_at: now,
            updated_at: now,
          },
          { transaction: tx }
        );
      }
      memberPk = member.member_id ?? member.id;
    }
    const latestSettlement = await Payment.findOne({
      where: { settled_from_payment_id: original.payment_id },
      order: [['payment_id', 'DESC']],
      transaction: tx,
    });
    const currentRemaining = Math.max(
      0,
      roundMoney(
        latestSettlement
          ? latestSettlement.remaining_amount
          : original.remaining_amount
      )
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
    const isRenewalSettlement =
      String(original.payment_type || '').toLowerCase() === 'membership' ||
      /\(Renewal\)/i.test(String(original.item_name_snapshot || ''));
    const receiptPrefix = 'REG';
    const receiptNo = generateCode(receiptPrefix, settlementCodeNumber);
    let resolvedSubscriptionId = original.subscription_id || null;
    let updatedSubscription = null;
    if (nextRemaining === 0 && Subscription) {
      const planNameClean = String(
        pendingData?.plan_name_snapshot ||
          original.item_name_snapshot ||
          'Membership Plan'
      )
        .replace(/\s*\((Registration|Renewal|Plan Switch|Settlement)\)$/gi, '')
        .trim();
      const matchedPlan =
        MembershipPlan && pendingData?.plan_id
          ? await MembershipPlan.findByPk(pendingData.plan_id, {
              transaction: tx,
            })
          : MembershipPlan && planNameClean
            ? await MembershipPlan.findOne({
                where: { name: planNameClean },
                transaction: tx,
              })
            : null;
      const durationMonths = Math.max(
        1,
        parseInt(
          pendingData?.duration_months_snapshot ??
            matchedPlan?.duration_months ??
            1,
          10
        )
      );
      const durationDays = Math.max(
        1,
        parseInt(
          pendingData?.duration_days_snapshot ??
            matchedPlan?.duration_days ??
            durationMonths * 30,
          10
        )
      );
      if (resolvedSubscriptionId) {
        const existingSub = await Subscription.findByPk(
          resolvedSubscriptionId,
          {
            transaction: tx,
            lock: tx.LOCK.UPDATE,
          }
        );
        if (existingSub && isRenewalSettlement) {
          const previousPeriodStart = existingSub.start_date ?? null;
          const previousPeriodEnd = existingSub.end_date ?? null;
          const previousHistory = parseRenewalHistory(
            existingSub.renewal_history
          );
          const resolvedDates = resolveRenewalDates({
            targetSub: existingSub,
            inputStartDate: null,
            durationDays,
            bonusDays: existingSub.bonus_days || 0,
            now,
          });
          const renewalHistoryEntry = buildRenewalHistoryEntry({
            previousStartDate: previousPeriodStart,
            previousEndDate: previousPeriodEnd,
            newStartDate:
              resolvedDates.renewalStartDate || resolvedDates.startedAt,
            newEndDate: resolvedDates.expiresAt,
            durationMonths,
            receiptNo,
            amount: nextOriginalPaid,
            paymentMethod: payment_method || original.payment_method || 'cash',
            now,
          });
          await existingSub.update(
            {
              end_date: resolvedDates.expiresAt,
              renewal_history: [renewalHistoryEntry, ...previousHistory],
              last_paid_date: toMyanmarDateOnly(now),
              last_receipt_no: receiptNo,
              status: 'active',
              updated_at: now,
            },
            { transaction: tx }
          );
        } else if (existingSub) {
          await existingSub.update(
            {
              last_paid_date: toMyanmarDateOnly(now),
              last_receipt_no: receiptNo,
              status: 'active',
              updated_at: now,
            },
            { transaction: tx }
          );
        }
        updatedSubscription = existingSub;
      } else {
        const subscriptionCode = await generateSubscriptionCode(Subscription, tx);
        let settlementBonusDays = Math.max(
          0,
          parseInt(pendingData?.bonus_days_snapshot || 0, 10)
        );
        let settlementPromoId = pendingData?.promotion_id || null;
        const promoCodeSnapshot =
          pendingData?.promo_code_snapshot ||
          original.promo_code_snapshot ||
          null;
        if (!settlementBonusDays && Promotion && promoCodeSnapshot) {
          const matchedPromo = await Promotion.findOne({
            where: { code: String(promoCodeSnapshot).toUpperCase() },
            transaction: tx,
          });
          if (matchedPromo) {
            settlementPromoId =
              settlementPromoId ||
              matchedPromo.promotion_id ||
              matchedPromo.id ||
              null;
            settlementBonusDays = Math.max(
              0,
              parseInt(matchedPromo.bonus_days || 0, 10)
            );
          }
        }
        const endDate = addInclusiveDays(now, durationDays + settlementBonusDays);
        const createdSub = await Subscription.create(
          {
            subscription_code: subscriptionCode,
            member_id: memberPk,
            plan_id: matchedPlan
              ? matchedPlan.plan_id ?? matchedPlan.id
              : null,
            promotion_id: settlementPromoId,
            billing_provider: pendingData?.billing_provider || 'manual',
            plan_name_snapshot:
              pendingData?.plan_name_snapshot ||
              matchedPlan?.name ||
              planNameClean ||
              'Membership Plan',
            duration_months_snapshot: durationMonths,
            base_price_snapshot:
              pendingData?.base_price_snapshot ?? matchedPlan?.price ?? null,
            registration_fee_snapshot:
              pendingData?.registration_fee_snapshot ?? 0,
            promo_code_snapshot: promoCodeSnapshot,
            discount_amount_snapshot:
              pendingData?.discount_amount_snapshot ??
              original.discount_amount_snapshot ??
              0,
            final_amount_snapshot: pendingData?.final_amount_snapshot ?? null,
            bonus_days: settlementBonusDays,
            start_date: now,
            end_date: endDate,
            last_paid_date: toMyanmarDateOnly(now),
            last_receipt_no: receiptNo,
            status: 'active',
            created_at: now,
            updated_at: now,
          },
          { transaction: tx }
        );
        resolvedSubscriptionId = createdSub.subscription_id ?? createdSub.id;
        updatedSubscription = createdSub;
        if (pendingData?.switch_from_subscription_id) {
          const oldSub = await Subscription.findByPk(
            pendingData.switch_from_subscription_id,
            { transaction: tx, lock: tx.LOCK.UPDATE }
          );
          if (oldSub && oldSub.status !== 'switched') {
            await oldSub.update(
              {
                status: 'switched',
                switched_to_subscription_id: resolvedSubscriptionId,
                updated_at: now,
              },
              { transaction: tx }
            );
          }
        }
      }
      if (member.status !== 'active') {
        await member.update(
          { status: 'active', updated_at: now },
          { transaction: tx }
        );
      }
    }
    const settlementPayment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix,
        payment_type: original.payment_type || 'registration',
        settled_from_payment_id: original.payment_id,
        member_id: memberPk,
        subscription_id: resolvedSubscriptionId,
        item_name_snapshot: `${original.item_name_snapshot || 'Membership'} (Settlement)`,
        promo_code_snapshot: original.promo_code_snapshot || null,
        base_amount_snapshot: payNow,
        discount_amount_snapshot: 0,
        paid_amount_snapshot: payNow,
        amount: payNow,
        remaining_amount: 0,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: 'paid',
      },
      tx,
      resolvedActor
    );
    await original.update(
      {
        member_id: memberPk,
        subscription_id: resolvedSubscriptionId,
        remaining_amount: nextRemaining,
        status: nextRemaining === 0 ? 'paid' : 'partial',
        updated_at: now,
      },
      { transaction: tx }
    );
    await tx.commit();
    return {
      member,
      subscription: updatedSubscription,
      original_payment: original,
      settlement_payment: settlementPayment,
      paid_total_so_far: nextOriginalPaid,
      remaining_amount: nextRemaining,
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
  previewSwitchMemberPlanService,
  settleMemberBalanceService,
};
