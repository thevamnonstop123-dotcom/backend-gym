'use strict';

const db = require('../models');
const { markSafeApplicationError } = require('../utils/safe-error-log');

const Promotion = db.Promotion;

const BENEFIT_TYPES = new Set([
  'discount_percent',
  'discount_amount',
  'bonus_days',
]);

const APPLICABLE_TO_VALUES = new Set([
  'membership',
  'daily_pass',
  'both',
]);

const ALLOWED_STATUSES = new Set(['active', 'inactive', 'expired']);

function createHttpError(status, message, code) {
  const defaultCodes = {
    400: 'VALIDATION_ERROR',
    404: 'PROMOTION_NOT_FOUND',
    409: 'PROMOTION_CODE_ALREADY_EXISTS',
  };

  const err = new Error(message);
  err.status = status;
  err.statusCode = status;
  err.code = code || defaultCodes[status] || 'VALIDATION_ERROR';
  return markSafeApplicationError(err);
}

function validateTextLength(value, name, maximum) {
  if (Array.from(value).length > maximum) {
    throw createHttpError(400, `Promotion ${name} must not exceed ${maximum} characters.`);
  }
}

function normalizeApplicableTo(rawApplicableTo, fallback = 'membership') {
  if (rawApplicableTo === undefined || rawApplicableTo === null || rawApplicableTo === '') {
    return fallback;
  }

  const normalized = String(rawApplicableTo)
    .trim()
    .toLowerCase()
    .replace(/[\s\-/()&]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const aliasMap = {
    membership: 'membership',
    memberships: 'membership',
    membership_plan: 'membership',
    daily_pass: 'daily_pass',
    dailypass: 'daily_pass',
    daily_passes: 'daily_pass',
    pass: 'daily_pass',
    both: 'both',
    all: 'both',
    membership_and_daily_pass: 'both',
    membership_daily_pass: 'both',
  };

  const resolved = aliasMap[normalized] || normalized;
  if (!APPLICABLE_TO_VALUES.has(resolved)) {
    throw createHttpError(
      400,
      'Invalid applicable_to. Allowed: membership, daily_pass, both.',
      'VALIDATION_ERROR'
    );
  }

  return resolved;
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
    throw createHttpError(400, `Invalid date format: ${rawDate}. Expected YYYY-MM-DD.`);
  }
  const parsed = new Date(`${str}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== str) {
    throw createHttpError(400, `Invalid calendar date: ${rawDate}.`);
  }
  return str;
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
        // fallback to line split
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

  const rawString = String(raw).trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(rawString)) {
    throw createHttpError(400, `${fieldName} must be a valid number.`);
  }
  const num = Number(rawString);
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
  // Keep decimal values as strings so Sequelize can pass an exact DECIMAL value
  // to MySQL rather than a binary floating-point approximation.
  return allowDecimal ? rawString : num;
}

function serializePromotion(promoInstance) {
  const plain = promoInstance.toJSON ? promoInstance.toJSON() : { ...promoInstance };
  const id = plain.promotion_id ?? plain.id;
  const normalizedDesc = normalizeDescription(plain.description);
  const expiredByDate = isEndDateExpired(plain.end_date);
  const exhaustedByUsage = isUsageLimitReached(plain.max_uses, plain.used_count);
  const rawStatus = String(plain.status || 'active').toLowerCase();
  const effectiveStatus =
    expiredByDate || exhaustedByUsage || rawStatus === 'expired'
      ? 'expired'
      : rawStatus;

  return {
    id,
    ...plain,
    status: effectiveStatus,
    is_expired: expiredByDate || rawStatus === 'expired',
    is_usage_exhausted: exhaustedByUsage,
    is_available: effectiveStatus === 'active',
    applicable_to: normalizeApplicableTo(plain.applicable_to, 'membership'),
    description: normalizedDesc ?? null,
  };
}

async function listPromotions({ role } = {}) {
  const rows = await Promotion.findAll({
    order: [['promotion_id', 'DESC']],
  });

  // Evaluate expiration and usage exhaustion on read so expired/exhausted
  // promotions are never surfaced as active to receptionists or dropdowns.
  const synced = rows.map(serializePromotion);

  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'receptionist') {
    return synced.filter(
      (item) =>
        Boolean(item.announced) &&
        item.is_available &&
        String(item.status).toLowerCase() === 'active'
    );
  }

  return synced;
}

async function getPromotionById(id) {
  const promo = await Promotion.findByPk(id);
  if (!promo) {
    throw createHttpError(404, 'Promotion not found.', 'PROMOTION_NOT_FOUND');
  }
  return serializePromotion(promo);
}

async function createPromotion(input = {}) {
  const transaction = await db.sequelize.transaction();
  try {
    const code = String(input.code || '').trim().toUpperCase();
    const title = String(input.title || '').trim();
    const applicableTo = normalizeApplicableTo(
      input.applicable_to ?? input.applicableTo ?? input.target_type ?? input.targetType,
      'membership'
    );
    const benefitType = String(
      input.benefit_type ?? input.benefitType ?? 'discount_percent'
    ).trim();

    if (!code) {
      throw createHttpError(400, 'Promotion code is required.', 'VALIDATION_ERROR');
    }
    if (!title) {
      throw createHttpError(400, 'Promotion title is required.', 'VALIDATION_ERROR');
    }
    validateTextLength(code, 'code', 50);
    validateTextLength(title, 'title', 120);
    if (!BENEFIT_TYPES.has(benefitType)) {
      throw createHttpError(
        400,
        'Invalid benefit_type. Allowed: discount_percent, discount_amount, bonus_days.',
        'VALIDATION_ERROR'
      );
    }

    const existingCode = await Promotion.findOne({
      where: { code },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (existingCode) {
      throw createHttpError(
        409,
        `Promotion code "${code}" already exists.`,
        'PROMOTION_CODE_ALREADY_EXISTS'
      );
    }

    let discountPercent = sanitizeOptionalNumber(
      input.discount_percent ?? input.discountPercent,
      { allowDecimal: true, min: 0.01, max: 100, fieldName: 'discount_percent' }
    );
    let discountAmount = sanitizeOptionalNumber(
      input.discount_amount ?? input.discountAmount,
      { allowDecimal: true, min: 0, max: null, fieldName: 'discount_amount' }
    );
    let bonusDays = sanitizeOptionalNumber(
      input.bonus_days ?? input.bonusDays,
      { allowDecimal: false, min: 1, max: 2147483647, fieldName: 'bonus_days' }
    );

    if (benefitType === 'discount_percent') {
      if (discountPercent === undefined || discountPercent === null) {
        throw createHttpError(
          400,
          'discount_percent is required for discount_percent.',
          'VALIDATION_ERROR'
        );
      }
      discountAmount = null;
      bonusDays = null;
    } else if (benefitType === 'discount_amount') {
      if (discountAmount === undefined || discountAmount === null) {
        throw createHttpError(
          400,
          'discount_amount is required for discount_amount.',
          'VALIDATION_ERROR'
        );
      }
      discountPercent = null;
      bonusDays = null;
    } else if (benefitType === 'bonus_days') {
      if (bonusDays === undefined || bonusDays === null) {
        throw createHttpError(
          400,
          'bonus_days is required for bonus_days.',
          'VALIDATION_ERROR'
        );
      }
      discountPercent = null;
      discountAmount = null;
    }

    const startDate = normalizeDateOnly(input.start_date ?? input.startDate ?? null);
    const endDate = normalizeDateOnly(input.end_date ?? input.endDate ?? null);
    if (startDate && endDate && endDate < startDate) {
      throw createHttpError(
        400,
        'end_date must not be before start_date.',
        'VALIDATION_ERROR'
      );
    }

    const maxUses = sanitizeOptionalNumber(input.max_uses ?? input.maxUses, {
      allowDecimal: false,
      min: 1,
      max: 2147483647,
      fieldName: 'max_uses',
    });
    const usedCount = 0;
    const description = normalizeDescription(input.description);
    const finalStatus = resolveStatus({
      endDate,
      maxUses,
      usedCount,
      requestedStatus: 'inactive',
    });

    const created = await Promotion.create(
      {
        code,
        applicable_to: applicableTo,
        title,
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
      },
      { transaction }
    );

    await transaction.commit();
    return serializePromotion(created);
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    if (err?.name === 'SequelizeUniqueConstraintError') {
      throw createHttpError(
        409,
        'Promotion code already exists.',
        'PROMOTION_CODE_ALREADY_EXISTS'
      );
    }
    throw err;
  }
}

async function updatePromotion(id, input = {}) {
  const transaction = await db.sequelize.transaction();
  try {
    const promo = await Promotion.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!promo) {
      throw createHttpError(404, 'Promotion not found.', 'PROMOTION_NOT_FOUND');
    }

    if (String(promo.status || '').toLowerCase() === 'expired') {
      throw createHttpError(
        400,
        'Expired promotions cannot be edited. Create a new promotion instead.',
        'VALIDATION_ERROR'
      );
    }

    const updates = {};

    if (input.code !== undefined) {
      const cleanCode = String(input.code).trim().toUpperCase();
      if (!cleanCode) {
        throw createHttpError(
          400,
          'Promotion code cannot be empty.',
          'VALIDATION_ERROR'
        );
      }
      validateTextLength(cleanCode, 'code', 50);
      if (cleanCode !== promo.code && Number(promo.used_count ?? 0) > 0) {
        throw createHttpError(
          400,
          'Cannot change promotion code after it has already been used.',
          'VALIDATION_ERROR'
        );
      }
      updates.code = cleanCode;
    }

    if (
      input.applicable_to !== undefined ||
      input.applicableTo !== undefined ||
      input.target_type !== undefined ||
      input.targetType !== undefined
    ) {
      updates.applicable_to = normalizeApplicableTo(
        input.applicable_to ?? input.applicableTo ?? input.target_type ?? input.targetType,
        promo.applicable_to || 'membership'
      );
    }

    if (input.title !== undefined) {
      const cleanTitle = String(input.title).trim();
      if (!cleanTitle) {
        throw createHttpError(
          400,
          'Promotion title cannot be empty.',
          'VALIDATION_ERROR'
        );
      }
      validateTextLength(cleanTitle, 'title', 120);
      updates.title = cleanTitle;
    }

    const nextBenefitType =
      input.benefit_type !== undefined || input.benefitType !== undefined
        ? String(input.benefit_type ?? input.benefitType).trim()
        : promo.benefit_type;

    if (!BENEFIT_TYPES.has(nextBenefitType)) {
      throw createHttpError(400, 'Invalid benefit_type.', 'VALIDATION_ERROR');
    }
    updates.benefit_type = nextBenefitType;

    const rawDiscountPercent =
      input.discount_percent !== undefined || input.discountPercent !== undefined
        ? sanitizeOptionalNumber(input.discount_percent ?? input.discountPercent, {
            allowDecimal: true,
            min: 0.01,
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
            max: 2147483647,
            fieldName: 'bonus_days',
          })
        : undefined;

    if (nextBenefitType === 'discount_percent') {
      const val =
        rawDiscountPercent !== undefined
          ? rawDiscountPercent
          : promo.discount_percent;
      if (val === null || val === undefined) {
        throw createHttpError(
          400,
          'discount_percent is required for discount_percent.',
          'VALIDATION_ERROR'
        );
      }
      updates.discount_percent = val;
      updates.discount_amount = null;
      updates.bonus_days = null;
    } else if (nextBenefitType === 'discount_amount') {
      const val =
        rawDiscountAmount !== undefined
          ? rawDiscountAmount
          : promo.discount_amount;
      if (val === null || val === undefined) {
        throw createHttpError(
          400,
          'discount_amount is required for discount_amount.',
          'VALIDATION_ERROR'
        );
      }
      updates.discount_amount = val;
      updates.discount_percent = null;
      updates.bonus_days = null;
    } else if (nextBenefitType === 'bonus_days') {
      const val = rawBonusDays !== undefined ? rawBonusDays : promo.bonus_days;
      if (val === null || val === undefined) {
        throw createHttpError(
          400,
          'bonus_days is required for bonus_days.',
          'VALIDATION_ERROR'
        );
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
    if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
      throw createHttpError(
        400,
        'end_date must not be before start_date.',
        'VALIDATION_ERROR'
      );
    }

    const nextMaxUses =
      input.max_uses !== undefined || input.maxUses !== undefined
        ? sanitizeOptionalNumber(input.max_uses ?? input.maxUses, {
            allowDecimal: false,
            min: 1,
            max: 2147483647,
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
      requestedStatus:
        input.status !== undefined ? input.status : promo.status,
    });

    await promo.update(updates, { transaction });
    await transaction.commit();
    return serializePromotion(promo);
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
}

async function announcePromotion(id) {
  const transaction = await db.sequelize.transaction();
  try {
    const promo = await Promotion.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!promo) {
      throw createHttpError(404, 'Promotion not found.', 'PROMOTION_NOT_FOUND');
    }

    const now = new Date();
    const history = Array.isArray(promo.history) ? promo.history : [];
    const normalizedEndDate = normalizeDateOnly(promo.end_date);
    const nextStatus = resolveStatus({
      endDate: normalizedEndDate,
      maxUses: promo.max_uses,
      usedCount: promo.used_count ?? 0,
      requestedStatus: 'active',
    });

    await promo.update(
      {
        announced: true,
        announced_at: promo.announced_at ?? now,
        status: nextStatus,
        history: [...history, { action: 'announced', at: now.toISOString() }],
      },
      { transaction }
    );
    await transaction.commit();
    return serializePromotion(promo);
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
}

module.exports = {
  listPromotions,
  getPromotionById,
  createPromotion,
  updatePromotion,
  announcePromotion,
  resolveStatus,
  normalizeDescription,
};
