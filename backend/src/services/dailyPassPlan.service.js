'use strict';

const db = require('../models');

const ALLOWED_TIERS = ['express', 'standard', 'premium'];
const ALLOWED_STATUSES = ['active', 'inactive'];

function normalizeTier(rawTier) {
  if (rawTier === undefined || rawTier === null || String(rawTier).trim() === '') {
    return undefined;
  }

  const tier = String(rawTier).trim().toLowerCase();
  if (!ALLOWED_TIERS.includes(tier)) {
    const err = new Error(`Invalid tier. Allowed values: ${ALLOWED_TIERS.join(', ')}`);
    err.statusCode = 400;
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
    return facilities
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
    : record;

  return {
    id: plain.dailyPassId,
    dailyPassId: plain.dailyPassId,
    tier: plain.tier,
    name: plain.tier,
    price: Number(plain.price ?? 0),
    currency: 'MMK',
    facilities: Array.isArray(plain.facilities) ? plain.facilities : (plain.facilities ?? []),
    status: plain.status || 'active',
    announced: Boolean(plain.announced),
    createdAt: plain.createdAt ?? null
  };
}

function buildCreatePayload(data = {}) {
  const rawTier = data.tier !== undefined ? data.tier : data.name;
  const tier = normalizeTier(rawTier);

  if (!tier) {
    const err = new Error('tier is required (express, standard, premium)');
    err.statusCode = 400;
    throw err;
  }

  const price = Number(data.price);
  if (data.price === undefined || data.price === '' || Number.isNaN(price) || price < 0) {
    const err = new Error('Valid price is required');
    err.statusCode = 400;
    throw err;
  }

  const payload = {
    tier,
    price
  };

  const facilities = normalizeFacilities(data.facilities);
  if (facilities !== undefined) {
    payload.facilities = facilities;
  }

  const status = normalizeStatus(data.status);
  if (status !== undefined) {
    payload.status = status;
  }

  if (data.announced !== undefined) {
    payload.announced = Boolean(data.announced);
  }

  return payload;
}

function buildUpdatePayload(data = {}) {
  const payload = {};

  const rawTier = data.tier !== undefined ? data.tier : data.name;
  const tier = normalizeTier(rawTier);
  if (tier !== undefined) {
    payload.tier = tier;
  }

  if (data.price !== undefined && data.price !== '') {
    const price = Number(data.price);
    if (Number.isNaN(price) || price < 0) {
      const err = new Error('Valid price is required');
      err.statusCode = 400;
      throw err;
    }
    payload.price = price;
  }

  const facilities = normalizeFacilities(data.facilities);
  if (facilities !== undefined) {
    payload.facilities = facilities;
  }

  const status = normalizeStatus(data.status);
  if (status !== undefined) {
    payload.status = status;
  }

  if (data.announced !== undefined) {
    payload.announced = Boolean(data.announced);
  }

  return payload;
}

async function getAll(query = {}) {
  const where = {};

  if (query && query.status) {
    const normalizedStatus = String(query.status).trim().toLowerCase();
    if (ALLOWED_STATUSES.includes(normalizedStatus)) {
      where.status = normalizedStatus;
    }
  }

  if (query && query.tier) {
    const normalizedTier = String(query.tier).trim().toLowerCase();
    if (ALLOWED_TIERS.includes(normalizedTier)) {
      where.tier = normalizedTier;
    }
  }

  const rows = await db.DailyPass.findAll({
    where,
    order: [['dailyPassId', 'DESC']]
  });

  return rows.map(normalizePlan).filter(Boolean);
}

async function getById(id) {
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return null;
  }

  const record = await db.DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  return normalizePlan(record);
}

async function create(data = {}) {
  const payload = buildCreatePayload(data);

  try {
    const created = await db.DailyPass.create(payload);
    return normalizePlan(created);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const conflictErr = new Error(`Tier "${payload.tier}" already exists`);
      conflictErr.statusCode = 409;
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

  const record = await db.DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  const payload = buildUpdatePayload(data);

  try {
    await record.update(payload);
    return normalizePlan(record);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const conflictErr = new Error(`Tier "${payload.tier}" already exists`);
      conflictErr.statusCode = 409;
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

  const record = await db.DailyPass.findByPk(planId);
  if (!record) {
    return null;
  }

  await record.update({ announced: true });
  return normalizePlan(record);
}

async function remove(id) {
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return false;
  }

  const deletedCount = await db.DailyPass.destroy({
    where: { dailyPassId: planId }
  });

  return deletedCount > 0;
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  announce,
  remove
};