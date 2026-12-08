'use strict';

const db = require('../models');
const DailyPass = db.DailyPass;

const ALLOWED_TIERS = ['express', 'standard', 'premium'];
const ALLOWED_STATUSES = ['active', 'inactive'];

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
    price: Number(plain.price ?? 0),
    currency: plain.currency || 'MMK',
    facilities: facilitiesValue,
    status: plain.status || 'active',
    announced: Boolean(plain.announced),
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

  const price = Number(data.price);
  if (data.price === undefined || data.price === '' || Number.isNaN(price) || price < 0) {
    const err = new Error('Valid price is required');
    err.statusCode = 400;
    err.status = 400;
    throw err;
  }

  const payload = {};
  setModelField(payload, modelAttributes, 'tier', 'tier', tier);
  setModelField(payload, modelAttributes, 'price', 'price', price);
  setModelField(
    payload,
    modelAttributes,
    'currency',
    'currency',
    String(data.currency || 'MMK').trim().toUpperCase()
  );

  const facilities = normalizeFacilities(data.facilities);
  if (facilities !== undefined) {
    setModelField(payload, modelAttributes, 'facilities', 'facilities', facilities);
  }

  const status = normalizeStatus(data.status);
  if (status !== undefined) {
    setModelField(payload, modelAttributes, 'status', 'status', status);
  }

  if (data.announced !== undefined) {
    setModelField(payload, modelAttributes, 'announced', 'announced', Boolean(data.announced) ? 1 : 0);
  }

  setModelField(payload, modelAttributes, 'createdAt', 'created_at', new Date());

  return payload;
}

function buildUpdatePayload(data = {}, modelAttributes = {}) {
  const payload = {};

  const rawTier = data.tier !== undefined ? data.tier : data.name;
  const tier = normalizeTier(rawTier);
  if (tier !== undefined) {
    setModelField(payload, modelAttributes, 'tier', 'tier', tier);
  }

  if (data.price !== undefined && data.price !== '') {
    const price = Number(data.price);
    if (Number.isNaN(price) || price < 0) {
      const err = new Error('Valid price is required');
      err.statusCode = 400;
      err.status = 400;
      throw err;
    }
    setModelField(payload, modelAttributes, 'price', 'price', price);
  }

  if (data.currency !== undefined) {
    setModelField(
      payload,
      modelAttributes,
      'currency',
      'currency',
      String(data.currency || 'MMK').trim().toUpperCase()
    );
  }

  const facilities = normalizeFacilities(data.facilities);
  if (facilities !== undefined) {
    setModelField(payload, modelAttributes, 'facilities', 'facilities', facilities);
  }

  const status = normalizeStatus(data.status);
  if (status !== undefined) {
    setModelField(payload, modelAttributes, 'status', 'status', status);
  }

  if (data.announced !== undefined) {
    setModelField(payload, modelAttributes, 'announced', 'announced', Boolean(data.announced) ? 1 : 0);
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
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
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
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return null;
  }

  const record = await DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  const attrs = DailyPass.rawAttributes || {};
  const payload = buildUpdatePayload(data, attrs);

  try {
    await record.update(payload);
    return normalizePlan(record);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const targetTier = getAttr(payload, 'tier', 'tier') ?? record.tier;
      const conflictErr = new Error(`Tier "${targetTier}" already exists`);
      conflictErr.statusCode = 409;
      conflictErr.status = 409;
      throw conflictErr;
    }
    throw err;
  }
}

async function announce(id) {
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return null;
  }

  const record = await DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  const attrs = DailyPass.rawAttributes || {};
  const updates = {};
  setModelField(updates, attrs, 'announced', 'announced', 1);

  await record.update(updates);
  return normalizePlan(record);
}

async function remove(id) {
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return false;
  }

  const attrs = DailyPass.rawAttributes || {};
  const where = {};
  setModelField(where, attrs, 'dailyPassId', 'daily_pass_id', planId);

  const deletedCount = await DailyPass.destroy({ where });
  return deletedCount > 0;
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  announce,
  remove,
};