'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const {
  generateReceiptNo,
  generateCode,
  generateSubscriptionCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');
const { expireDailyPassGuests, toDateOnly } = require('./guest-status.service');
const { toMyanmarDateOnly, effectiveStartInstant } = require('../utils/dateTime');
const { requireMmk } = require('../utils/currency');
const { toCents, fromCents } = require('../utils/numeric-contract');

const {
  sequelize,
  Member,
  Subscription,
  Payment,
  DailyPass,
  Guest,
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

function addDays(dateOnly, days) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}

function resolveCreatorAudit(payload = {}, actor = null) {
  const src = actor && typeof actor === 'object' ? actor : {};
  const rawUserId =
    src.user_id ??
    src.id ??
    src.admin_id ??
    null;
  const parsedUserId =
    rawUserId != null && /^\d+$/.test(String(rawUserId).trim())
      ? Number(rawUserId)
      : null;

  const isStripe =
    String(payload.payment_method || '').toLowerCase() === 'stripe' ||
    Boolean(payload.stripe_invoice_id || payload.stripe_payment_intent_id);

  const createdByRole =
    normalizeEmptyToNull(
      src.role ??
        (isStripe ? 'stripe' : null)
    )?.toLowerCase() || null;

  const createdByName =
    normalizeEmptyToNull(
      src.full_name ??
        src.name ??
        src.username ??
        (isStripe ? 'Stripe Auto' : null)
    ) || null;

  return {
    created_by_user_id: parsedUserId,
    created_by_name: createdByName,
    created_by_role: createdByRole,
  };
}

function mapToModelAttributes(model, values) {
  const normalize = (value) =>
    String(value).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const attributes = model.rawAttributes || {};
  const mapped = {};

  for (const [inputKey, value] of Object.entries(values)) {
    const normalizedKey = normalize(inputKey);
    const attribute = Object.entries(attributes).find(
      ([key, definition]) =>
        normalize(key) === normalizedKey ||
        normalize(definition.field || key) === normalizedKey
    );
    if (attribute) mapped[attribute[0]] = value;
  }

  return mapped;
}

function parsePendingRegistrationData(value) {
  let current = value;
  for (let i = 0; i < 3; i += 1) {
    if (!current) return {};
    if (typeof current === 'object') return current;
    if (typeof current === 'string') {
      try {
        current = JSON.parse(current);
      } catch (_err) {
        return {};
      }
    } else {
      return {};
    }
  }
  return current && typeof current === 'object' ? current : {};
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

function serializePaymentRow(row, options = {}) {
  const plain =
    row && typeof row.toJSON === 'function' ? row.toJSON() : { ...row };
  const memberObj = plain.member || {};
  const guestObj = plain.guest || {};
  const subObj = plain.subscription || {};
  const pendingReg = parsePendingRegistrationData(
    plain.pending_registration_data
  );

  const resolvedMemberName =
    plain.member_name ||
    memberObj.full_name ||
    pendingReg.full_name ||
    pendingReg.member_name ||
    guestObj.fullName ||
    guestObj.full_name ||
    plain.guest_name ||
    null;

  const resolvedMemberCode =
    plain.member_code ||
    memberObj.member_code ||
    pendingReg.member_code ||
    null;

  const resolvedPhone =
    plain.phone ||
    plain.member_phone ||
    memberObj.phone ||
    pendingReg.phone ||
    pendingReg.member_phone ||
    guestObj.phone ||
    plain.guest_phone ||
    null;

  const resolvedSubCode =
    subObj.subscription_code ||
    (plain.subscription_id ? plain.subscription_code : null) ||
    null;

  const guestStatus = plain.guest_status || guestObj.status || null;
  const guestActiveUntil =
    plain.guest_active_until ||
    guestObj.active_until ||
    guestObj.activeUntil ||
    null;

  const includeCreatorAudit =
    String(options.viewerRole || '').toLowerCase() === 'admin';

  const serialized = {
    ...plain,
    receipt_printed: plain.receipt_printed ?? plain.receiptPrinted ?? 0,
    receipt_no: plain.receipt_no ?? plain.receiptNo ?? null,
    member_id: plain.member_id ?? memberObj.member_id ?? null,
    guest_id: plain.guest_id ?? guestObj.guestId ?? guestObj.guest_id ?? null,
    guest_name:
      plain.guest_name || guestObj.fullName || guestObj.full_name || null,
    guest_phone: plain.guest_phone || guestObj.phone || null,
    full_name:
      plain.full_name ||
      resolvedMemberName ||
      guestObj.fullName ||
      guestObj.full_name ||
      memberObj.full_name ||
      null,
    member_code: resolvedMemberCode,
    member_name: resolvedMemberName,
    payer_name: plain.payer_name || resolvedMemberName,
    payer_code: plain.payer_code || resolvedMemberCode,
    phone: resolvedPhone,
    member_phone: plain.member_phone || resolvedPhone,
    payer_phone: plain.payer_phone || resolvedPhone,
    subscription_code: resolvedSubCode,
    guest_status: guestStatus,
    guest_active_until: guestActiveUntil,
  };

  if (includeCreatorAudit) {
    serialized.created_by_user_id = plain.created_by_user_id ?? null;
    serialized.created_by_name = plain.created_by_name ?? null;
    serialized.created_by_role = plain.created_by_role ?? null;
  } else {
    delete serialized.created_by_user_id;
    delete serialized.created_by_name;
    delete serialized.created_by_role;
  }

  return serialized;
}

async function createPaymentRecord(payload, externalTx = null, actor = null) {
  const ownTx = !externalTx;
  const tx = externalTx || (await sequelize.transaction());

  try {
    const currency = requireMmk(payload.currency);
    function moneyCents(value) {
      let cents;
      try { cents = toCents(value); } catch (_) {
        const error = new Error('Invalid monetary amount.'); error.statusCode = 400; throw error;
      }
      if (cents < 0n || cents > 999999999999n) {
        const error = new Error('Monetary amount is outside the permitted range.'); error.statusCode = 400; throw error;
      }
      return cents;
    }
    const baseCents = moneyCents(payload.base_amount_snapshot ?? payload.amount);
    const discountCents = moneyCents(payload.discount_amount_snapshot ?? 0);
    if (discountCents > baseCents) {
      const error = new Error('Discount exceeds the base amount.'); error.statusCode = 400; throw error;
    }
    const netCents = baseCents - discountCents;
    const paidCents = moneyCents(payload.paid_amount_snapshot ?? payload.amount);
    if (paidCents > netCents) {
      const error = new Error('Payment exceeds the amount due.'); error.statusCode = 400; throw error;
    }
    const remainingCents = payload.remaining_amount != null
      ? moneyCents(payload.remaining_amount) : (netCents > paidCents ? netCents - paidCents : 0n);
    const baseAmount = fromCents(baseCents);
    const discountAmount = fromCents(discountCents);
    const effectivePaid = fromCents(paidCents);
    const remainingAmount = fromCents(remainingCents);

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

    const pendingDataSerialized =
      payload.pending_registration_data == null
        ? null
        : typeof payload.pending_registration_data === 'string'
          ? payload.pending_registration_data
          : JSON.stringify(payload.pending_registration_data);

    const resolvedPaidAt =
      payload.paid_at !== undefined
        ? payload.paid_at
        : effectivePaid > 0 || resolvedStatus === 'paid'
          ? new Date()
          : null;

    if (resolvedStatus === 'paid' && (!resolvedPaidAt || Number.isNaN(new Date(resolvedPaidAt).getTime()))) {
      const err = new Error('Paid transactions require a valid payment time.');
      err.statusCode = 400;
      throw err;
    }
    const creatorAudit = resolveCreatorAudit(payload, actor);

    const payment = await Payment.create(
      mapToModelAttributes(Payment, {
        receipt_no: receiptNo,
        payment_type: payload.payment_type || 'membership',
        member_id: payload.member_id || null,
        guest_id: payload.guest_id || null,
        subscription_id: payload.subscription_id || null,
        pending_registration_data: pendingDataSerialized,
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
        payment_method: String(payload.payment_method || 'cash').toLowerCase(),
        mobile_provider: normalizeEmptyToNull(
          payload.mobile_provider ?? payload.mobileProvider
        ),
        reference_id: normalizeEmptyToNull(payload.reference_id),
        payment_proof_url: normalizeEmptyToNull(payload.payment_proof_url),
        stripe_invoice_id: normalizeEmptyToNull(payload.stripe_invoice_id),
        stripe_payment_intent_id: normalizeEmptyToNull(
          payload.stripe_payment_intent_id
        ),
        receipt_printed: 0,
        currency,
        status: resolvedStatus,
        created_by_user_id: creatorAudit.created_by_user_id,
        created_by_name: creatorAudit.created_by_name,
        created_by_role: creatorAudit.created_by_role,
        paid_at: resolvedPaidAt,
        created_at: new Date(),
      }),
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

async function checkoutDailyPassService(input, actor = null) {
  const tx = await sequelize.transaction();
  try {
    const {
      member_id,
      guest_name,
      guest_phone,
      pass_name,
      plan_id,
      paid_amount,
      payment_method = 'cash',
      mobile_provider = input.mobileProvider,
      reference_id,
      payment_proof_url,
      promo_code,
      visit_date,
      status,
    } = input;

    const cleanGuestName = normalizeEmptyToNull(guest_name);
    const cleanGuestPhone = normalizeEmptyToNull(guest_phone);
    if (!cleanGuestName || !cleanGuestPhone) {
      const err = new Error(
        'Guest name and phone are required for daily pass checkout.'
      );
      err.statusCode = 400;
      throw err;
    }

    const plan = plan_id
      ? await DailyPass.findByPk(plan_id, { transaction: tx, lock: tx.LOCK.UPDATE })
      : null;
    if (!plan || plan.status !== 'active' || !plan.announced) {
      const err = new Error('The selected daily pass plan is unavailable.');
      err.statusCode = 400;
      throw err;
    }

    requireMmk(plan.currency);
    const rawBase = toNumber(plan.price, 0);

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
        lock: tx.LOCK.UPDATE,
      });
      const today = toMyanmarDateOnly(new Date());
      const target = promotion?.applicable_to;
      if (!promotion || (promotion.start_date && String(promotion.start_date).slice(0, 10) > today) ||
          (promotion.end_date && String(promotion.end_date).slice(0, 10) < today) ||
          (promotion.max_uses != null && Number(promotion.used_count || 0) >= Number(promotion.max_uses)) ||
          (target && !['daily_pass', 'both'].includes(target))) {
        const err = new Error('The promotion is unavailable.');
        err.statusCode = 400;
        throw err;
      }
    }

    const promoCalc = computeDiscount({
      baseAmount: rawBase,
      promotion,
      promoCode: cleanCode,
    });

    const netTotal = Math.max(0, roundMoney(rawBase - promoCalc.discountAmount));
    const requestedStatus = String(status || 'paid').toLowerCase();
    if (requestedStatus === 'partial') {
      const err = new Error(
        'Partial payments are not allowed for daily passes.'
      );
      err.statusCode = 400;
      throw err;
    }
    if (!['paid', 'pending', 'failed'].includes(requestedStatus)) {
      const err = new Error(
        'Daily pass payment status must be paid, pending, or failed.'
      );
      err.statusCode = 400;
      throw err;
    }

    const requestedPaid =
      paid_amount !== undefined && paid_amount !== null
        ? Math.max(0, roundMoney(paid_amount))
        : requestedStatus === 'paid'
          ? netTotal
          : 0;
    if (requestedStatus === 'paid' && requestedPaid < netTotal) {
      const err = new Error('Daily pass payments must be paid in full.');
      err.statusCode = 400;
      throw err;
    }
    if (requestedStatus !== 'paid' && requestedPaid > 0) {
      const err = new Error(
        'Pending or failed daily pass payments cannot include a paid amount.'
      );
      err.statusCode = 400;
      throw err;
    }
    const effectivePaid = requestedStatus === 'paid' ? netTotal : 0;
    const remainingAmount = requestedStatus === 'paid' ? 0 : netTotal;
    const resolvedStatus = requestedStatus;

    const itemNameSnapshot =
      normalizeEmptyToNull(pass_name) || plan?.name || plan?.tier || 'Daily Pass';

    const dailyPassId = plan.daily_pass_id;
    let guest = null;
    const paymentSucceeded = resolvedStatus === 'paid';
    if (paymentSucceeded) {
      guest = await Guest.findOne({
        where: { fullName: cleanGuestName, phone: cleanGuestPhone },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (guest?.status === 'blocked') {
        const err = new Error('Blocked guests cannot purchase a daily pass.');
        err.statusCode = 403;
        throw err;
      }

      const visitDate = toDateOnly(visit_date || new Date());
      const today = toDateOnly();
      const existingActiveUntil = guest?.activeUntil
        ? toDateOnly(guest.activeUntil)
        : null;
      const validityStart =
        existingActiveUntil && existingActiveUntil >= visitDate
          ? addDays(existingActiveUntil, 1)
          : visitDate;
      const activeUntil = addDays(validityStart, promoCalc.bonusDays);
      const guestStatus = activeUntil >= today ? 'active' : 'inactive';

      if (guest) {
        const guestType =
          guest.guestType === 'class' ? 'both' : guest.guestType || 'daily_pass';
        await guest.update(
          {
            guestType,
            status: guestStatus,
            activeUntil,
            visitCount: Number(guest.visitCount || 0) + 1,
            lastVisitedAt: visit_date || new Date(),
            updatedAt: new Date(),
          },
          { transaction: tx }
        );
      } else {
        guest = await Guest.create(
          {
            fullName: cleanGuestName,
            phone: cleanGuestPhone,
            guestType: 'daily_pass',
            status: guestStatus,
            activeUntil,
            visitCount: 1,
            lastVisitedAt: visit_date || new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          { transaction: tx }
        );
      }
    }

    const receiptNo = await generateReceiptNo(Payment, 'PAS', tx);

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'PAS',
        payment_type: 'daily',
        member_id: member_id || null,
        guest_id: guest?.guestId || null,
        subscription_id: null,
        daily_pass_id: dailyPassId,
        item_name_snapshot: itemNameSnapshot,
        promo_code_snapshot: promoCalc.promoCodeSnapshot,
        base_amount_snapshot: rawBase,
        discount_amount_snapshot: promoCalc.discountAmount,
        paid_amount_snapshot: effectivePaid,
        amount: effectivePaid,
        remaining_amount: remainingAmount,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        paid_at: resolvedStatus === 'paid' ? new Date() : null,
        status: resolvedStatus,
      },
      tx,
      actor
    );

    if (promotion && promoCalc.promotionId && resolvedStatus === 'paid') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      payment: serializePaymentRow(
        {
          ...payment.toJSON(),
          guest: guest?.toJSON?.() || null,
        },
        { viewerRole: actor?.role }
      ),
      guest: guest?.toJSON?.() || null,
      daily_pass_id: dailyPassId,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function listPaymentsService({
  payment_type,
  status,
  q,
  viewerRole,
} = {}) {
  await expireDailyPassGuests();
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
        model: Guest,
        as: 'guest',
        attributes: [
          'guestId',
          'fullName',
          'phone',
          'guestType',
          'status',
          'activeUntil',
          'visitCount',
          'lastVisitedAt',
        ],
        required: false,
      },
      {
        model: DailyPass,
        as: 'dailyPass',
        attributes: ['daily_pass_id', 'tier', 'price'],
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

  return payments.map((row) => serializePaymentRow(row, { viewerRole }));
}

async function settlePartialPaymentService(paymentId, input = {}, actor = null) {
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
    requireMmk(original.currency);
    if (original.payment_type === 'daily') {
      const err = new Error('Daily pass payments cannot be settled partially.');
      err.statusCode = 400;
      throw err;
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
    const originalPaidTotal = roundMoney(
      toNumber(original.paid_amount_snapshot ?? original.amount, 0) + payNow
    );

    let resolvedMemberId = original.member_id || null;
    let resolvedSubscriptionId = original.subscription_id || null;
    let createdMember = null;
    let createdSub = null;
    const receiptNo = await generateReceiptNo(Payment, 'REG', tx);
    const now = new Date();

    const registration = parsePendingRegistrationData(
      original.pending_registration_data ||
        input.pending_registration_data ||
        input.registration_data
    );
    const memberName = normalizeEmptyToNull(
      registration.full_name ||
        registration.member_name ||
        input.full_name ||
        input.member_name ||
        original.member_name ||
        original.guest_name
    );
    const memberPhone = normalizeEmptyToNull(
      registration.phone ||
        registration.member_phone ||
        input.phone ||
        input.member_phone ||
        original.phone
    );

    const isPlanSwitchSettlement =
      registration.mode === 'plan_switch' ||
      /\(Plan Switch\)/i.test(String(original.item_name_snapshot || ''));

    const isRegistrationLikeFlow =
      original.payment_type === 'registration' ||
      isPlanSwitchSettlement ||
      Boolean(
        registration.full_name ||
          registration.phone ||
          registration.plan_id ||
          input.full_name ||
          input.phone
      );

    if (
      nextRemaining === 0 &&
      isRegistrationLikeFlow &&
      (!resolvedSubscriptionId || isPlanSwitchSettlement) &&
      Subscription
    ) {
      if (
        (!resolvedMemberId && !memberName) ||
        (!resolvedMemberId && !memberPhone)
      ) {
        const err = new Error(
          'Pending registration data is incomplete; full_name and phone are required to complete registration.'
        );
        err.statusCode = 400;
        throw err;
      }

      const sharedSeq = await nextSharedSequenceNumber(
        { Member, Subscription, Payment },
        tx
      );
      const subscriptionCode = await generateSubscriptionCode(Subscription, tx);

      if (!resolvedMemberId && Member) {
        const cleanEmail = normalizeEmptyToNull(
          registration.email || input.email
        );
        const orConditions = [{ phone: memberPhone }];
        if (cleanEmail) {
          orConditions.push({ email: cleanEmail });
        }

        const existingMember = await Member.findOne({
          where: { [Op.or]: orConditions },
          transaction: tx,
        });

        if (existingMember) {
          createdMember = existingMember;
          resolvedMemberId = existingMember.member_id ?? existingMember.id;
        } else {
          const memberCode =
            normalizeEmptyToNull(registration.member_code) ||
            generateCode('MEM', sharedSeq);
          createdMember = await Member.create(
            {
              member_code: memberCode,
              full_name: memberName,
              phone: memberPhone,
              email: cleanEmail,
              image: normalizeEmptyToNull(registration.image),
              status: 'active',
              created_at: now,
              updated_at: now,
            },
            { transaction: tx }
          );
          resolvedMemberId = createdMember.member_id ?? createdMember.id;
        }
      } else if (resolvedMemberId && Member) {
        createdMember = await Member.findByPk(resolvedMemberId, {
          transaction: tx,
          lock: tx.LOCK.UPDATE,
        });
      }

      const planNameClean = String(
        registration.plan_name_snapshot ||
          original.item_name_snapshot ||
          'Membership Plan'
      )
        .replace(
          /\s*\((Registration|Plan Switch|Plan Change|Settlement)\)$/gi,
          ''
        )
        .trim();

      const resolvedPlanIdInput =
        registration.plan_id ?? input.plan_id ?? null;

      let matchedPlan = MembershipPlan
        ? resolvedPlanIdInput
          ? await MembershipPlan.findByPk(resolvedPlanIdInput, {
              transaction: tx,
            })
          : planNameClean
            ? await MembershipPlan.findOne({
                where: { name: planNameClean },
                transaction: tx,
              })
            : null
        : null;

      if (!matchedPlan && MembershipPlan) {
        matchedPlan = await MembershipPlan.findOne({
          order: [['plan_id', 'ASC']],
          transaction: tx,
        });
      }

      const resolvedPlanId =
        matchedPlan?.plan_id ?? matchedPlan?.id ?? resolvedPlanIdInput ?? null;

      if (!resolvedPlanId) {
        const err = new Error(
          'Membership plan could not be resolved for completing subscription.'
        );
        err.statusCode = 400;
        throw err;
      }

      const durationMonths = Math.max(
        1,
        parseInt(
          registration.duration_months_snapshot ??
            matchedPlan?.duration_months ??
            1,
          10
        )
      );
      const bonusDays = Math.max(
        0,
        parseInt(registration.bonus_days_snapshot ?? 0, 10)
      );
      const baseDays = Math.max(
        1,
        parseInt(
          registration.duration_days_snapshot ?? durationMonths * 30,
          10
        )
      );
      const totalDays = baseDays + bonusDays;

      const startDate = effectiveStartInstant(now, registration.start_date);
      const endDate = new Date(startDate);
      endDate.setUTCDate(endDate.getUTCDate() + Math.max(0, totalDays - 1));

      createdSub = await Subscription.create(
        {
          subscription_code: subscriptionCode,
          member_id: resolvedMemberId,
          plan_id: resolvedPlanId,
          promotion_id: registration.promotion_id || null,
          billing_provider: registration.billing_provider || 'manual',
          plan_name_snapshot:
            registration.plan_name_snapshot ||
            matchedPlan?.name ||
            planNameClean ||
            'Membership Plan',
          duration_months_snapshot: durationMonths,
          base_price_snapshot:
            registration.base_price_snapshot ?? matchedPlan?.price ?? null,
          registration_fee_snapshot:
            registration.registration_fee_snapshot ?? 0,
          promo_code_snapshot:
            registration.promo_code_snapshot ||
            original.promo_code_snapshot ||
            null,
          discount_amount_snapshot:
            registration.discount_amount_snapshot ?? null,
          final_amount_snapshot: toNumber(
            registration.final_amount_snapshot ?? original.base_amount_snapshot,
            originalPaidTotal
          ),
          bonus_days: bonusDays,
          start_date: startDate,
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

      if (
        isPlanSwitchSettlement &&
        createdMember &&
        registration.credit_snapshot &&
        registration.credit_snapshot.remaining_credit !== undefined
      ) {
        const nextCredit = Math.max(
          0,
          roundMoney(registration.credit_snapshot.remaining_credit)
        );
        await createdMember.update(
          { credit_balance: nextCredit, updated_at: now },
          { transaction: tx }
        );
      }

      const switchFromId =
        registration.switch_from_subscription_id || original.subscription_id;
      if (isPlanSwitchSettlement && switchFromId) {
        const oldSub = await Subscription.findByPk(switchFromId, {
          transaction: tx,
          lock: tx.LOCK.UPDATE,
        });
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

    const settlementPayment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'REG',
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
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: nextRemaining === 0 ? 'paid' : 'partial',
      },
      tx,
      actor
    );

    await original.update(
      {
        member_id: resolvedMemberId,
        subscription_id: resolvedSubscriptionId,
        remaining_amount: nextRemaining,
        status: nextRemaining === 0 ? 'paid' : 'partial',
        pending_registration_data: nextRemaining === 0 && resolvedSubscriptionId ? null : original.pending_registration_data,
        paid_at:
          nextRemaining === 0 ? original.paid_at || now : original.paid_at,
      },
      { transaction: tx }
    );

    await tx.commit();
    return {
      original_payment: serializePaymentRow(original, {
        viewerRole: actor?.role,
      }),
      settlement_payment: serializePaymentRow(settlementPayment, {
        viewerRole: actor?.role,
      }),
      member: createdMember?.toJSON
        ? createdMember.toJSON()
        : createdMember || null,
      subscription: createdSub?.toJSON
        ? createdSub.toJSON()
        : createdSub || null,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function markReceiptPrintedService(identifier, options = {}) {
  const cleanIdentifier = String(identifier).trim();
  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({
      where: {
        [Op.or]: [
          { payment_id: /^\d+$/.test(cleanIdentifier) ? cleanIdentifier : -1 },
          { receipt_no: cleanIdentifier },
        ],
      },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!payment) {
      const err = new Error('Receipt / payment not found.');
      err.statusCode = 404;
      throw err;
    }

    await payment.update({ receipt_printed: 1, print_count: Number(payment.print_count || 0) + 1 }, { transaction: tx });
    await tx.commit();
    return serializePaymentRow(payment, { viewerRole: options.viewerRole });
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  createPaymentRecord,
  checkoutDailyPassService,
  listPaymentsService,
  settlePartialPaymentService,
  markReceiptPrintedService,
};