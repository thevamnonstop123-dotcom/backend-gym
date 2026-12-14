const db = require('../models');
const { markSafeApplicationError } = require('../utils/safe-error-log');

const Promotion = db.Promotion;

const BENEFIT_TYPES = new Set([
  'discount_percent',
  'discount_amount',
  'bonus_days',
]);

const ALLOWED_STATUSES = new Set(['active', 'inactive', 'expired']);
const APPLICABLE_TARGETS = new Set(['membership', 'daily_pass', 'both']);

function createHttpError(status, message, code = null) {
  const err = new Error(message);
  err.status = status;
  err.statusCode = status;
  if (code) {
    err.code = code;
    markSafeApplicationError(err);
  }
  return err;
}

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeDateOnly(rawDate) {
  if (!rawDate) return null;
  const str = String(rawDate).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    throw createHttpError(
      400,
      `Invalid date format: ${rawDate}. Expected YYYY-MM-DD.`
    );
  }
  return str;
}

function normalizeApplicableTo(rawTarget, { allowEmpty = false } = {}) {
  if (rawTarget === undefined || rawTarget === null || String(rawTarget).trim() === '') {
    return allowEmpty ? null : 'membership';
  }
  const normalized = String(rawTarget).trim().toLowerCase();
  if (!APPLICABLE_TARGETS.has(normalized)) {
    throw createHttpError(
      400,
      `Invalid applicable_to: ${rawTarget}. Allowed: membership, daily_pass, both.`
    );
  }
  return normalized;
}

function matchesTargetContext(promoTarget, contextTarget) {
  if (!contextTarget) return true;
  const target = normalizeApplicableTo(promoTarget);
  const ctx = normalizeApplicableTo(contextTarget);

  if (ctx === 'both') return true;
  return target === 'both' || target === ctx;
}

function isEndDateExpired(endDate) {
  if (!endDate) return false;
  const cleanEnd = String(endDate).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanEnd)) return false;
  return cleanEnd < getTodayDateString();
}

function isUsageLimitReached(maxUses, usedCount = 0) {
  if (maxUses === null || maxUses === undefined || maxUses === '') return false;
  const limit = Number(maxUses);
  if (Number.isNaN(limit) || limit <= 0) return false;
  const used = Number(usedCount ?? 0);
  return (Number.isNaN(used) ? 0 : used) >= limit;
}

function resolveStatus({
  endDate,
  maxUses,
  usedCount = 0,
  requestedStatus = 'active',
}) {
  if (isEndDateExpired(endDate) || isUsageLimitReached(maxUses, usedCount)) {
    return 'expired';
  }

  const normalized = String(requestedStatus || 'active').toLowerCase();
  if (!ALLOWED_STATUSES.has(normalized)) {
    throw createHttpError(400, `Invalid promotion status: ${requestedStatus}`);
  }

  return normalized;
}

function normalizeDescription(rawDescription) {
  if (rawDescription === undefined) return undefined;
  if (rawDescription === null || rawDescription === '') return null;

  if (Array.isArray(rawDescription)) {
    const cleaned = rawDescription
      .map((item) => String(item).trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }

  if (typeof rawDescription === 'string') {
    const trimmed = rawDescription.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .map((item) => String(item).trim())
            .filter(Boolean);
          return cleaned.length > 0 ? cleaned : null;
        }
      } catch {
        // fallback to line/comma split
      }
    }

    const cleaned = trimmed
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }

  return null;
}

function sanitizeOptionalNumber(
  raw,
  { allowDecimal = true, min = 0, max = null, fieldName }
) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;

  const num = Number(raw);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    throw createHttpError(400, `${fieldName} must be a valid number.`);
  }
  if (!allowDecimal && !Number.isInteger(num)) {
    throw createHttpError(400, `${fieldName} must be a whole number.`);
  }
  if (num < min) {
    throw createHttpError(400, `${fieldName} must be at least ${min}.`);
  }
  if (max !== null && num > max) {
    throw createHttpError(400, `${fieldName} must not exceed ${max}.`);
  }
  return num;
}

async function syncPromotionStatusIfNeeded(promoInstance) {
  if (!promoInstance) return promoInstance;

  const computedStatus = resolveStatus({
    endDate: promoInstance.end_date,
    maxUses: promoInstance.max_uses,
    usedCount: promoInstance.used_count ?? 0,
    requestedStatus: promoInstance.status,
  });

  if (promoInstance.status !== computedStatus) {
    await promoInstance.update({ status: computedStatus });
  }

  return promoInstance;
}

function serializePromotion(promoInstance) {
  const plain = promoInstance.toJSON ? promoInstance.toJSON() : { ...promoInstance };
  const id = plain.promotion_id ?? plain.id;
  const normalizedDesc = normalizeDescription(plain.description);

  return {
    id,
    ...plain,
    applicable_to: normalizeApplicableTo(plain.applicable_to),
    description: normalizedDesc ?? null,
  };
}

async function listPromotions({ role, applicableTo } = {}) {
  const filterTarget = normalizeApplicableTo(applicableTo, { allowEmpty: true });

  const rows = await Promotion.findAll({
    order: [['promotion_id', 'DESC']],
  });

  const synced = [];
  for (const row of rows) {
    await syncPromotionStatusIfNeeded(row);
    const serialized = serializePromotion(row);

    if (filterTarget && !matchesTargetContext(serialized.applicable_to, filterTarget)) {
      continue;
    }

    synced.push(serialized);
  }

  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'receptionist') {
    return synced.filter(
      (item) =>
        Boolean(item.announced) && String(item.status).toLowerCase() === 'active'
    );
  }

  return synced;
}

async function getPromotionById(id) {
  const promo = await Promotion.findByPk(id);
  if (!promo) {
    throw createHttpError(404, 'Promotion not found.');
  }
  await syncPromotionStatusIfNeeded(promo);
  return serializePromotion(promo);
}

async function validatePromotionForContext({
  code,
  targetType,
  referenceDate,
}) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    throw createHttpError(400, 'Promotion code is required.');
  }

  const promo = await Promotion.findOne({ where: { code: cleanCode } });
  if (!promo) {
    throw createHttpError(404, `Promotion code "${cleanCode}" not found.`);
  }

  await syncPromotionStatusIfNeeded(promo);
  const serialized = serializePromotion(promo);

  if (String(serialized.status || '').toLowerCase() !== 'active') {
    throw createHttpError(
      400,
      `Promotion code "${cleanCode}" is ${serialized.status}.`
    );
  }

  if (targetType && !matchesTargetContext(serialized.applicable_to, targetType)) {
    throw createHttpError(
      400,
      `Promotion code "${cleanCode}" is not applicable to ${targetType}.`
    );
  }

  const checkDate = referenceDate
    ? normalizeDateOnly(referenceDate)
    : getTodayDateString();

  if (serialized.start_date && checkDate < String(serialized.start_date).slice(0, 10)) {
    throw createHttpError(
      400,
      `Promotion code "${cleanCode}" is not active until ${serialized.start_date}.`
    );
  }

  if (serialized.end_date && checkDate > String(serialized.end_date).slice(0, 10)) {
    throw createHttpError(
      400,
      `Promotion code "${cleanCode}" expired on ${serialized.end_date}.`
    );
  }

  if (isUsageLimitReached(serialized.max_uses, serialized.used_count)) {
    throw createHttpError(
      400,
      `Promotion code "${cleanCode}" has reached its usage limit.`
    );
  }

  return serialized;
}

async function createPromotion(input = {}) {
  const code = String(input.code || '').trim().toUpperCase();
  const title = String(input.title || '').trim();
  const applicableTo = normalizeApplicableTo(
    input.applicable_to ?? input.applicableTo
  );
  const benefitType = String(
    input.benefit_type ?? input.benefitType ?? 'discount_percent'
  ).trim();

  if (!code) {
    throw createHttpError(400, 'Promotion code is required.');
  }
  if (!title) {
    throw createHttpError(400, 'Promotion title is required.');
  }
  if (!BENEFIT_TYPES.has(benefitType)) {
    throw createHttpError(
      400,
      'Invalid benefit_type. Allowed: discount_percent, discount_amount, bonus_days.'
    );
  }

  const existingCode = await Promotion.findOne({ where: { code } });
  if (existingCode) {
    throw createHttpError(
      409,
      `Promotion code "${code}" already exists.`,
      'PROMOTION_CODE_ALREADY_EXISTS'
    );
  }

  let discountPercent = sanitizeOptionalNumber(
    input.discount_percent ?? input.discountPercent,
    { allowDecimal: true, min: 0, max: 100, fieldName: 'discount_percent' }
  );
  let discountAmount = sanitizeOptionalNumber(
    input.discount_amount ?? input.discountAmount,
    { allowDecimal: true, min: 0, max: null, fieldName: 'discount_amount' }
  );
  let bonusDays = sanitizeOptionalNumber(
    input.bonus_days ?? input.bonusDays,
    { allowDecimal: false, min: 1, max: null, fieldName: 'bonus_days' }
  );

  if (benefitType === 'discount_percent') {
    if (discountPercent === undefined || discountPercent === null) {
      throw createHttpError(
        400,
        'discount_percent is required for discount_percent.'
      );
    }
    discountAmount = null;
    bonusDays = null;
  } else if (benefitType === 'discount_amount') {
    if (discountAmount === undefined || discountAmount === null) {
      throw createHttpError(
        400,
        'discount_amount is required for discount_amount.'
      );
    }
    discountPercent = null;
    bonusDays = null;
  } else if (benefitType === 'bonus_days') {
    if (bonusDays === undefined || bonusDays === null) {
      throw createHttpError(400, 'bonus_days is required for bonus_days.');
    }
    discountPercent = null;
    discountAmount = null;
  }

  const startDate = normalizeDateOnly(input.start_date ?? input.startDate ?? null);
  const endDate = normalizeDateOnly(input.end_date ?? input.endDate ?? null);
  const maxUses = sanitizeOptionalNumber(input.max_uses ?? input.maxUses, {
    allowDecimal: false,
    min: 1,
    max: null,
    fieldName: 'max_uses',
  });
  const usedCount = 0;
  const description = normalizeDescription(input.description);
  const finalStatus = resolveStatus({
    endDate,
    maxUses,
    usedCount,
    requestedStatus: input.status || 'active',
  });

  let created;
  try {
    created = await Promotion.create({
      code,
      title,
      applicable_to: applicableTo,
      description: description ?? null,
      benefit_type: benefitType,
      discount_percent: discountPercent ?? null,
      discount_amount: discountAmount ?? null,
      bonus_days: bonusDays ?? null,
      start_date: startDate,
      end_date: endDate,
      max_uses: maxUses ?? null,
      used_count: usedCount,
      status: finalStatus,
      announced: Boolean(input.announced ?? false),
    });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      throw createHttpError(
        409,
        `Promotion code "${code}" already exists.`,
        'PROMOTION_CODE_ALREADY_EXISTS'
      );
    }
    throw err;
  }

  return serializePromotion(created);
}

async function updatePromotion(id, input = {}) {
  const promo = await Promotion.findByPk(id);
  if (!promo) {
    throw createHttpError(404, 'Promotion not found.');
  }

  await syncPromotionStatusIfNeeded(promo);
  if (String(promo.status || '').toLowerCase() === 'expired') {
    throw createHttpError(
      400,
      'Expired promotions cannot be edited. Create a new promotion instead.'
    );
  }

  const updates = {};

  if (input.code !== undefined) {
    const cleanCode = String(input.code).trim().toUpperCase();
    if (!cleanCode) {
      throw createHttpError(400, 'Promotion code cannot be empty.');
    }
    if (cleanCode !== promo.code && Number(promo.used_count ?? 0) > 0) {
      throw createHttpError(
        400,
        'Cannot change promotion code after it has already been used.'
      );
    }
    if (cleanCode !== promo.code) {
      const duplicate = await Promotion.findOne({ where: { code: cleanCode } });
      if (duplicate) {
        throw createHttpError(
          409,
          `Promotion code "${cleanCode}" already exists.`,
          'PROMOTION_CODE_ALREADY_EXISTS'
        );
      }
    }
    updates.code = cleanCode;
  }

  if (input.title !== undefined) {
    const cleanTitle = String(input.title).trim();
    if (!cleanTitle) {
      throw createHttpError(400, 'Promotion title cannot be empty.');
    }
    updates.title = cleanTitle;
  }

  if (input.applicable_to !== undefined || input.applicableTo !== undefined) {
    updates.applicable_to = normalizeApplicableTo(
      input.applicable_to ?? input.applicableTo
    );
  }

  const nextBenefitType =
    input.benefit_type !== undefined || input.benefitType !== undefined
      ? String(input.benefit_type ?? input.benefitType).trim()
      : promo.benefit_type;

  if (!BENEFIT_TYPES.has(nextBenefitType)) {
    throw createHttpError(400, 'Invalid benefit_type.');
  }
  updates.benefit_type = nextBenefitType;

  const rawDiscountPercent =
    input.discount_percent !== undefined || input.discountPercent !== undefined
      ? sanitizeOptionalNumber(input.discount_percent ?? input.discountPercent, {
          allowDecimal: true,
          min: 0,
          max: 100,
          fieldName: 'discount_percent',
        })
      : undefined;

  const rawDiscountAmount =
    input.discount_amount !== undefined || input.discountAmount !== undefined
      ? sanitizeOptionalNumber(input.discount_amount ?? input.discountAmount, {
          allowDecimal: true,
          min: 0,
          max: null,
          fieldName: 'discount_amount',
        })
      : undefined;

  const rawBonusDays =
    input.bonus_days !== undefined || input.bonusDays !== undefined
      ? sanitizeOptionalNumber(input.bonus_days ?? input.bonusDays, {
          allowDecimal: false,
          min: 1,
          max: null,
          fieldName: 'bonus_days',
        })
      : undefined;

  if (nextBenefitType === 'discount_percent') {
    const val =
      rawDiscountPercent !== undefined ? rawDiscountPercent : promo.discount_percent;
    if (val === null || val === undefined) {
      throw createHttpError(
        400,
        'discount_percent is required for discount_percent.'
      );
    }
    updates.discount_percent = val;
    updates.discount_amount = null;
    updates.bonus_days = null;
  } else if (nextBenefitType === 'discount_amount') {
    const val =
      rawDiscountAmount !== undefined ? rawDiscountAmount : promo.discount_amount;
    if (val === null || val === undefined) {
      throw createHttpError(
        400,
        'discount_amount is required for discount_amount.'
      );
    }
    updates.discount_amount = val;
    updates.discount_percent = null;
    updates.bonus_days = null;
  } else if (nextBenefitType === 'bonus_days') {
    const val = rawBonusDays !== undefined ? rawBonusDays : promo.bonus_days;
    if (val === null || val === undefined) {
      throw createHttpError(400, 'bonus_days is required for bonus_days.');
    }
    updates.bonus_days = val;
    updates.discount_percent = null;
    updates.discount_amount = null;
  }

  const nextStartDate =
    input.start_date !== undefined || input.startDate !== undefined
      ? normalizeDateOnly(input.start_date ?? input.startDate)
      : promo.start_date;

  const nextEndDate =
    input.end_date !== undefined || input.endDate !== undefined
      ? normalizeDateOnly(input.end_date ?? input.endDate)
      : promo.end_date;

  const nextMaxUses =
    input.max_uses !== undefined || input.maxUses !== undefined
      ? sanitizeOptionalNumber(input.max_uses ?? input.maxUses, {
          allowDecimal: false,
          min: 1,
          max: null,
          fieldName: 'max_uses',
        })
      : promo.max_uses;

  const currentUsedCount = Number(promo.used_count ?? 0);

  updates.start_date = nextStartDate;
  updates.end_date = nextEndDate;
  updates.max_uses = nextMaxUses;

  if (input.description !== undefined) {
    updates.description = normalizeDescription(input.description);
  }

  if (input.announced !== undefined) {
    updates.announced = Boolean(input.announced);
  }

  updates.status = resolveStatus({
    endDate: nextEndDate,
    maxUses: nextMaxUses,
    usedCount: currentUsedCount,
    requestedStatus: input.status !== undefined ? input.status : promo.status,
  });

  try {
    await promo.update(updates);
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      throw createHttpError(
        409,
        `Promotion code "${updates.code || promo.code}" already exists.`,
        'PROMOTION_CODE_ALREADY_EXISTS'
      );
    }
    throw err;
  }

  return serializePromotion(promo);
}

async function announcePromotion(id) {
  const promo = await Promotion.findByPk(id);
  if (!promo) {
    throw createHttpError(404, 'Promotion not found.');
  }

  await syncPromotionStatusIfNeeded(promo);
  await promo.update({ announced: true });
  return serializePromotion(promo);
}

module.exports = {
  listPromotions,
  getPromotionById,
  validatePromotionForContext,
  createPromotion,
  updatePromotion,
  announcePromotion,
  resolveStatus,
  normalizeDescription,
  normalizeApplicableTo,
};