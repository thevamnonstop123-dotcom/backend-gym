'use strict';

const db = require('../models');
const MembershipPlan = db.MembershipPlan;

function hasOwn(obj, key) {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function getAttr(plain, camelKey, snakeKey) {
  if (hasOwn(plain, camelKey) && plain[camelKey] !== undefined) return plain[camelKey];
  if (hasOwn(plain, snakeKey) && plain[snakeKey] !== undefined) return plain[snakeKey];
  return undefined;
}

function setModelField(target, modelAttributes, camelKey, snakeKey, value) {
  if (modelAttributes[snakeKey]) {
    target[snakeKey] = value;
  } else if (modelAttributes[camelKey]) {
    target[camelKey] = value;
  } else {
    target[snakeKey] = value;
  }
}

function parseFacilities(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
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
  return [];
}

function normalizePlan(record) {
  if (!record) return null;
  const plain = typeof record.get === 'function'
    ? record.get({ plain: true })
    : (typeof record.toJSON === 'function' ? record.toJSON() : { ...record });

  const resolvedId =
    getAttr(plain, 'planId', 'plan_id') ??
    getAttr(plain, 'id', 'id');

  const durationMonths =
    Number(getAttr(plain, 'durationMonths', 'duration_months') ?? plain.duration) || 1;

  const registrationFee =
    Number(getAttr(plain, 'registrationFee', 'registration_fee')) || 0;

  const stripePriceId =
    getAttr(plain, 'stripePriceId', 'stripe_price_id') ?? null;

  const rawFacilities =
    getAttr(plain, 'facilities', 'facilities') ??
    getAttr(plain, 'benefits', 'benefits');

  const facilities = parseFacilities(rawFacilities);

  return {
    ...plain,
    id: resolvedId,
    planId: resolvedId,
    plan_id: resolvedId,
    name: plain.name,
    tier: plain.tier ?? null,
    duration: durationMonths,
    duration_months: durationMonths,
    price: Number(plain.price) || 0,
    registrationFee,
    registration_fee: registrationFee,
    currency: plain.currency || 'MMK',
    stripePriceId,
    stripe_price_id: stripePriceId,
    status: plain.status === 'inactive' ? 'inactive' : 'active',
    announced: Boolean(plain.announced),
    facilities,
    benefits: facilities,
  };
}

function getOrderColumn(modelAttributes) {
  if (modelAttributes.plan_id) return 'plan_id';
  if (modelAttributes.planId) return 'planId';
  if (modelAttributes.id) return 'id';
  return 'plan_id';
}

const membershipPlanService = {
  async getAll(filters = {}) {
    const attrs = MembershipPlan.rawAttributes || {};
    const where = {};

    if (filters.tier && filters.tier !== 'All') {
      where.tier = filters.tier;
    }
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.announced !== undefined) {
      const announcedBool = filters.announced === true || filters.announced === 'true';
      setModelField(where, attrs, 'announced', 'announced', announcedBool ? 1 : 0);
    }

    const rows = await MembershipPlan.findAll({
      where,
      order: [[getOrderColumn(attrs), 'DESC']],
    });
    return rows.map(normalizePlan);
  },

  async getById(id) {
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }
    return normalizePlan(item);
  },

  async create(payload = {}) {
    const attrs = MembershipPlan.rawAttributes || {};
    const name = String(payload.name || '').trim();
    const tierRaw = payload.tier !== undefined ? String(payload.tier).trim() : '';
    const rawDuration =
      payload.duration_months !== undefined ? payload.duration_months : payload.duration;
    const durationMonths = Number(rawDuration);
    const price = Number(payload.price);
    const rawRegFee =
      payload.registration_fee !== undefined
        ? payload.registration_fee
        : payload.registrationFee;
    const registrationFee = rawRegFee !== undefined ? Number(rawRegFee) : 0;
    const facilities = parseFacilities(payload.facilities ?? payload.benefits);
    const rawStripePriceId =
      payload.stripe_price_id !== undefined
        ? payload.stripe_price_id
        : payload.stripePriceId;

    if (!name) {
      const err = new Error('Plan name is required.');
      err.status = 400;
      throw err;
    }
    if (!Number.isFinite(durationMonths) || durationMonths < 1) {
      const err = new Error('Duration must be at least 1 month.');
      err.status = 400;
      throw err;
    }
    if (!Number.isFinite(price) || price < 1) {
      const err = new Error('Price must be greater than 0.');
      err.status = 400;
      throw err;
    }

    const data = {};
    setModelField(data, attrs, 'name', 'name', name);
    setModelField(data, attrs, 'tier', 'tier', tierRaw || null);
    setModelField(data, attrs, 'durationMonths', 'duration_months', durationMonths);
    setModelField(data, attrs, 'price', 'price', price);
    setModelField(
      data,
      attrs,
      'registrationFee',
      'registration_fee',
      Number.isFinite(registrationFee) && registrationFee >= 0 ? registrationFee : 0
    );
    setModelField(
      data,
      attrs,
      'currency',
      'currency',
      String(payload.currency || 'MMK').trim().toUpperCase()
    );
    setModelField(
      data,
      attrs,
      'stripePriceId',
      'stripe_price_id',
      rawStripePriceId ? String(rawStripePriceId).trim() : null
    );
    setModelField(
      data,
      attrs,
      'status',
      'status',
      payload.status === 'inactive' ? 'inactive' : 'active'
    );
    setModelField(data, attrs, 'announced', 'announced', 0);
    setModelField(data, attrs, 'facilities', 'facilities', facilities);

    const created = await MembershipPlan.create(data);
    return normalizePlan(created);
  },

  async update(id, payload = {}) {
    const attrs = MembershipPlan.rawAttributes || {};
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    const updates = {};

    if (payload.name !== undefined) {
      const name = String(payload.name).trim();
      if (!name) {
        const err = new Error('Plan name cannot be empty.');
        err.status = 400;
        throw err;
      }
      setModelField(updates, attrs, 'name', 'name', name);
    }

    if (payload.tier !== undefined) {
      const tier = String(payload.tier).trim();
      setModelField(updates, attrs, 'tier', 'tier', tier || null);
    }

    const hasDuration =
      payload.duration_months !== undefined || payload.duration !== undefined;
    if (hasDuration) {
      const rawDuration =
        payload.duration_months !== undefined ? payload.duration_months : payload.duration;
      const durationMonths = Number(rawDuration);
      if (!Number.isFinite(durationMonths) || durationMonths < 1) {
        const err = new Error('Duration must be at least 1 month.');
        err.status = 400;
        throw err;
      }
      setModelField(updates, attrs, 'durationMonths', 'duration_months', durationMonths);
    }

    if (payload.price !== undefined) {
      const price = Number(payload.price);
      if (!Number.isFinite(price) || price < 1) {
        const err = new Error('Price must be greater than 0.');
        err.status = 400;
        throw err;
      }
      setModelField(updates, attrs, 'price', 'price', price);
    }

    const hasRegFee =
      payload.registration_fee !== undefined || payload.registrationFee !== undefined;
    if (hasRegFee) {
      const rawRegFee =
        payload.registration_fee !== undefined
          ? payload.registration_fee
          : payload.registrationFee;
      const registrationFee = Number(rawRegFee);
      if (!Number.isFinite(registrationFee) || registrationFee < 0) {
        const err = new Error('Registration fee cannot be negative.');
        err.status = 400;
        throw err;
      }
      setModelField(updates, attrs, 'registrationFee', 'registration_fee', registrationFee);
    }

    const hasStripePriceId =
      payload.stripe_price_id !== undefined || payload.stripePriceId !== undefined;
    if (hasStripePriceId) {
      const rawStripePriceId =
        payload.stripe_price_id !== undefined
          ? payload.stripe_price_id
          : payload.stripePriceId;
      setModelField(
        updates,
        attrs,
        'stripePriceId',
        'stripe_price_id',
        rawStripePriceId ? String(rawStripePriceId).trim() : null
      );
    }

    if (payload.currency !== undefined) {
      setModelField(
        updates,
        attrs,
        'currency',
        'currency',
        String(payload.currency || 'MMK').trim().toUpperCase()
      );
    }

    if (payload.status !== undefined) {
      setModelField(
        updates,
        attrs,
        'status',
        'status',
        payload.status === 'inactive' ? 'inactive' : 'active'
      );
    }

    if (payload.announced !== undefined) {
      setModelField(updates, attrs, 'announced', 'announced', Boolean(payload.announced) ? 1 : 0);
    }

    if (payload.facilities !== undefined || payload.benefits !== undefined) {
      setModelField(
        updates,
        attrs,
        'facilities',
        'facilities',
        parseFacilities(payload.facilities ?? payload.benefits)
      );
    }

    await item.update(updates);
    return normalizePlan(item);
  },

  async announce(id) {
    const attrs = MembershipPlan.rawAttributes || {};
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    const updates = {};
    setModelField(updates, attrs, 'announced', 'announced', 1);
    await item.update(updates);
    return normalizePlan(item);
  },

  async remove(id) {
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    const plain = item.toJSON();
    const resolvedId = getAttr(plain, 'planId', 'plan_id') ?? id;

    await item.destroy();
    return { deleted: true, id: resolvedId, plan_id: resolvedId };
  },
};

module.exports = membershipPlanService;