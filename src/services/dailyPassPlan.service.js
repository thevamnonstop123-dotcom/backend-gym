'use strict';

const db = require('../models');
const DailyPass = db.DailyPass;

const ALLOWED_TIERS = ['express', 'standard', 'premium'];
const ALLOWED_STATUSES = ['active', 'inactive'];

function normalizeBigIntId(id) {
  const value = String(id ?? '').trim();
  if (!/^[1-9]\d*$/.test(value)) return null;
  try {
    if (BigInt(value) > 18446744073709551615n) return null;
  } catch {
    return null;
  }
  return value;
}

function hasOwn(obj, key) {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function getAttr(plain, camelKey, snakeKey) {
  if (hasOwn(plain, camelKey) && plain[camelKey] !== undefined) return plain[camelKey];
  if (hasOwn(plain, snakeKey) && plain[snakeKey] !== undefined) return plain[snakeKey];
  return undefined;
}

function setModelField(target, modelAttributes, camelKey, snakeKey, value) {
  if (modelAttributes[camelKey]) {
    target[camelKey] = value;
  } else if (modelAttributes[snakeKey]) {
    target[snakeKey] = value;
  } else {
    target[snakeKey] = value;
  }
}

function getOrderColumn(modelAttributes) {
  if (modelAttributes.dailyPassId) return 'dailyPassId';
  if (modelAttributes.daily_pass_id) return 'daily_pass_id';
  return 'daily_pass_id';
}

function normalizeTier(rawTier) {
  if (rawTier === undefined || rawTier === null || String(rawTier).trim() === '') {
    return undefined;
  }

  const tier = String(rawTier).trim().toLowerCase();
  if (!ALLOWED_TIERS.includes(tier)) {
    const err = new Error(`Invalid tier. Allowed values: ${ALLOWED_TIERS.join(', ')}`);
    err.statusCode = 400;
    err.status = 400;
    throw err;
  }

  return tier;
}

function normalizeStatus(rawStatus) {
  if (rawStatus === undefined || rawStatus === null || String(rawStatus).trim() === '') {
    return undefined;
  }

  const status = String(rawStatus).trim().toLowerCase();
  if (!ALLOWED_STATUSES.includes(status)) {
    const err = new Error(`Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`);
    err.statusCode = 400;
    err.status = 400;
    throw err;
  }

  return status;
}

function normalizeDateOnly(value) {
  if (value === undefined) return undefined;
  if (value === null || String(value).trim() === '') return null;
  const date = String(value).trim();
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    const err = new Error('Effective dates must use YYYY-MM-DD.');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return date;
}

function parseHistory(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function appendHistory(existingHistory, entry) {
  const list = parseHistory(existingHistory);
  return [
    {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      action: entry.action,
      at: entry.at || new Date().toISOString(),
      previous: entry.previous ?? null,
      current: entry.current ?? null,
    },
    ...list,
  ];
}

function normalizeFacilities(facilities) {
  if (facilities === undefined) {
    return undefined;
  }

  if (facilities === null || facilities === '') {
    return null;
  }

  if (Array.isArray(facilities)) {
    return facilities.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof facilities === 'string') {
    const trimmed = facilities.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // Comma-separated string ဖြစ်နေရင် ခွဲယူမယ်
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return facilities;
}

function normalizePlan(record) {
  if (!record) {
    return null;
  }

  const plain = typeof record.get === 'function'
    ? record.get({ plain: true })
    : (typeof record.toJSON === 'function' ? record.toJSON() : { ...record });

  const resolvedId = getAttr(plain, 'dailyPassId', 'daily_pass_id') ?? plain.id;
  const createdAt = getAttr(plain, 'createdAt', 'created_at') ?? null;
  const announcedAt = getAttr(plain, 'announcedAt', 'announced_at') ?? null;
  const effectiveFrom = getAttr(plain, 'effectiveFrom', 'effective_from') ?? null;
  const effectiveTo = getAttr(plain, 'effectiveTo', 'effective_to') ?? null;
  const history = parseHistory(getAttr(plain, 'history', 'history'));

  const facilitiesValue = Array.isArray(plain.facilities)
    ? plain.facilities
    : (plain.facilities ?? []);

  return {
    ...plain,
    id: resolvedId,
    dailyPassId: resolvedId,
    daily_pass_id: resolvedId,
    tier: plain.tier,
    name: plain.tier,
    // Sequelize returns DECIMAL as a string; retain it exactly for API users.
    price: String(plain.price ?? '0.00'),
    currency: plain.currency || 'MMK',
    facilities: facilitiesValue,
    status: plain.status || 'active',
    announced: Boolean(plain.announced),
    announced_at: announcedAt,
    announcedAt,
    effective_from: effectiveFrom,
    effectiveFrom,
    effective_to: effectiveTo,
    effectiveTo,
    history,
    createdAt,
    created_at: createdAt,
  };
}

function buildCreatePayload(data = {}, modelAttributes = {}) {
  const rawTier = data.tier !== undefined ? data.tier : data.name;
  const tier = normalizeTier(rawTier);

  if (!tier) {
    const err = new Error('tier is required (express, standard, premium)');
    err.statusCode = 400;
    err.status = 400;
    throw err;
  }

  const price = String(data.price ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(price) || !/\d/.test(price)) {
    const err = new Error('Valid price is required');
    err.statusCode = 400;
    err.status = 400;
    throw err;
  }

  const now = new Date();
  const currency = String(data.currency || 'MMK').trim().toUpperCase();
  const facilities = normalizeFacilities(data.facilities);
  const status = normalizeStatus(data.status) || 'inactive';
  const isAnnounced = data.announced !== undefined ? Boolean(data.announced) : false;
  const announcedAt = isAnnounced ? now : null;

  const rawEffectiveFrom =
    data.effective_from !== undefined ? data.effective_from : data.effectiveFrom;
  const rawEffectiveTo =
    data.effective_to !== undefined ? data.effective_to : data.effectiveTo;
  const effectiveFrom = normalizeDateOnly(rawEffectiveFrom) ?? null;
  const effectiveTo = normalizeDateOnly(rawEffectiveTo) ?? null;

  const initialHistory = appendHistory([], {
    action: 'created',
    at: now.toISOString(),
    current: {
      tier,
      price,
      currency,
      facilities: facilities ?? [],
      status,
      announced: isAnnounced ? 1 : 0,
      announced_at: announcedAt,
      effective_from: effectiveFrom,
      effective_to: effectiveTo,
    },
  });

  const payload = {};
  setModelField(payload, modelAttributes, 'tier', 'tier', tier);
  setModelField(payload, modelAttributes, 'price', 'price', price);
  setModelField(payload, modelAttributes, 'currency', 'currency', currency);

  if (facilities !== undefined) {
    setModelField(payload, modelAttributes, 'facilities', 'facilities', facilities);
  }

  setModelField(payload, modelAttributes, 'status', 'status', status);
  setModelField(payload, modelAttributes, 'announced', 'announced', isAnnounced ? 1 : 0);
  setModelField(payload, modelAttributes, 'announcedAt', 'announced_at', announcedAt);
  setModelField(payload, modelAttributes, 'effectiveFrom', 'effective_from', effectiveFrom);
  setModelField(payload, modelAttributes, 'effectiveTo', 'effective_to', effectiveTo);
  setModelField(payload, modelAttributes, 'history', 'history', initialHistory);
  setModelField(payload, modelAttributes, 'createdAt', 'created_at', now);

  return payload;
}

function buildUpdatePayload(data = {}, existingPlain = {}, modelAttributes = {}) {
  const payload = {};
  const previous = {};
  const current = {};

  const trackChange = (camelKey, snakeKey, prevVal, nextVal) => {
    if (String(prevVal ?? '') !== String(nextVal ?? '')) {
      previous[snakeKey] = prevVal ?? null;
      current[snakeKey] = nextVal ?? null;
      setModelField(payload, modelAttributes, camelKey, snakeKey, nextVal);
    }
  };

  const rawTier = data.tier !== undefined ? data.tier : data.name;
  const tier = normalizeTier(rawTier);
  if (tier !== undefined) {
    trackChange('tier', 'tier', existingPlain.tier, tier);
  }

  if (data.price !== undefined && data.price !== '') {
    const price = String(data.price).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(price)) {
      const err = new Error('Valid price is required');
      err.statusCode = 400;
      err.status = 400;
      throw err;
    }
    trackChange('price', 'price', existingPlain.price, price);
  }

  if (data.currency !== undefined) {
    const currency = String(data.currency || 'MMK').trim().toUpperCase();
    trackChange('currency', 'currency', existingPlain.currency, currency);
  }

  const facilities = normalizeFacilities(data.facilities);
  if (facilities !== undefined) {
    const prevFac = existingPlain.facilities ?? null;
    if (JSON.stringify(prevFac) !== JSON.stringify(facilities)) {
      previous.facilities = prevFac;
      current.facilities = facilities;
      setModelField(payload, modelAttributes, 'facilities', 'facilities', facilities);
    }
  }

  const status = normalizeStatus(data.status);
  if (status !== undefined) {
    trackChange('status', 'status', existingPlain.status, status);
  }

  const rawEffectiveFrom =
    data.effective_from !== undefined ? data.effective_from : data.effectiveFrom;
  const effFrom = normalizeDateOnly(rawEffectiveFrom);
  if (effFrom !== undefined) {
    const prevEffFrom = normalizeDateOnly(
      getAttr(existingPlain, 'effectiveFrom', 'effective_from')
    );
    trackChange('effectiveFrom', 'effective_from', prevEffFrom, effFrom);
  }

  const rawEffectiveTo =
    data.effective_to !== undefined ? data.effective_to : data.effectiveTo;
  const effTo = normalizeDateOnly(rawEffectiveTo);
  if (effTo !== undefined) {
    const prevEffTo = normalizeDateOnly(
      getAttr(existingPlain, 'effectiveTo', 'effective_to')
    );
    trackChange('effectiveTo', 'effective_to', prevEffTo, effTo);
  }

  if (data.announced !== undefined) {
    const nextAnnounced = Boolean(data.announced) ? 1 : 0;
    const prevAnnounced = Boolean(existingPlain.announced) ? 1 : 0;
    trackChange('announced', 'announced', prevAnnounced, nextAnnounced);

    const prevAnnouncedAt = getAttr(existingPlain, 'announcedAt', 'announced_at');
    if (nextAnnounced === 1 && !prevAnnouncedAt) {
      const now = new Date();
      trackChange('announcedAt', 'announced_at', prevAnnouncedAt, now);
    }
  }

  if (Object.keys(current).length > 0) {
    const existingHistory = getAttr(existingPlain, 'history', 'history');
    const nextHistory = appendHistory(existingHistory, {
      action: 'updated',
      at: new Date().toISOString(),
      previous,
      current,
    });
    setModelField(payload, modelAttributes, 'history', 'history', nextHistory);
  }

  return payload;
}

async function getAll(query = {}) {
  const attrs = DailyPass.rawAttributes || {};
  const where = {};

  if (query && query.status) {
    const normalizedStatus = String(query.status).trim().toLowerCase();
    if (ALLOWED_STATUSES.includes(normalizedStatus)) {
      setModelField(where, attrs, 'status', 'status', normalizedStatus);
    }
  }

  if (query && query.tier) {
    const normalizedTier = String(query.tier).trim().toLowerCase();
    if (ALLOWED_TIERS.includes(normalizedTier)) {
      setModelField(where, attrs, 'tier', 'tier', normalizedTier);
    }
  }

  const rows = await DailyPass.findAll({
    where,
    order: [[getOrderColumn(attrs), 'DESC']],
  });

  return rows.map(normalizePlan).filter(Boolean);
}

async function getById(id) {
  const planId = normalizeBigIntId(id);
  if (!planId) {
    return null;
  }

  const record = await DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  return normalizePlan(record);
}

async function create(data = {}) {
  const attrs = DailyPass.rawAttributes || {};
  const payload = buildCreatePayload(data, attrs);

  try {
    const created = await DailyPass.create(payload);
    return normalizePlan(created);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const conflictErr = new Error(`Tier "${getAttr(payload, 'tier', 'tier')}" already exists`);
      conflictErr.statusCode = 409;
      conflictErr.status = 409;
      throw conflictErr;
    }
    throw err;
  }
}

async function update(id, data = {}) {
  const planId = normalizeBigIntId(id);
  if (!planId) {
    return null;
  }

  const transaction = await db.sequelize.transaction();
  try {
    const record = await DailyPass.findByPk(planId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!record) {
      await transaction.commit();
      return null;
    }
    const attrs = DailyPass.rawAttributes || {};
    const existingPlain = record.get({ plain: true });
    const payload = buildUpdatePayload(data, existingPlain, attrs);
    if (payload.tier !== undefined || payload.price !== undefined || payload.currency !== undefined) {
      const paymentCount = await db.Payment.count({ where: { dailyPassId: planId }, transaction, lock: transaction.LOCK.UPDATE });
      if (paymentCount > 0) {
        const conflictErr = new Error('A referenced daily pass cannot have its tier, price, or currency changed.');
        conflictErr.statusCode = 409;
        conflictErr.status = 409;
        throw conflictErr;
      }
    }
    if (Object.keys(payload).length > 0) {
      await record.update(payload, { transaction });
    }
    await transaction.commit();
    return normalizePlan(record);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const targetTier = data.tier ?? data.name ?? 'daily pass';
      const conflictErr = new Error(`Tier "${targetTier}" already exists`);
      conflictErr.statusCode = 409;
      conflictErr.status = 409;
      await transaction.rollback();
      throw conflictErr;
    }
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
}

async function announce(id) {
  const planId = normalizeBigIntId(id);
  if (!planId) {
    return null;
  }

  const transaction = await db.sequelize.transaction();
  try {
  const record = await DailyPass.findByPk(planId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!record) {
    await transaction.commit();
    return null;
  }

  const attrs = DailyPass.rawAttributes || {};
  const existingPlain = record.get({ plain: true });
  const now = new Date();
  const prevAnnounced = Boolean(existingPlain.announced) ? 1 : 0;
  const prevAnnouncedAt = getAttr(existingPlain, 'announcedAt', 'announced_at');
  const nextAnnouncedAt = prevAnnouncedAt || now;
  const existingHistory = getAttr(existingPlain, 'history', 'history');

  const nextHistory = appendHistory(existingHistory, {
    action: 'announced',
    at: now.toISOString(),
    previous: {
      announced: prevAnnounced,
      announced_at: prevAnnouncedAt ?? null,
    },
    current: {
      announced: 1,
      announced_at: nextAnnouncedAt,
    },
  });

  const updates = {};
  setModelField(updates, attrs, 'announced', 'announced', 1);
  setModelField(updates, attrs, 'announcedAt', 'announced_at', nextAnnouncedAt);
  setModelField(updates, attrs, 'history', 'history', nextHistory);

  await record.update(updates, { transaction });
  await transaction.commit();
  return normalizePlan(record);
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  announce,
};
