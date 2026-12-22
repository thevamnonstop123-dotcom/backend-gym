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

function normalizeDateOnly(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str) return null;
  const date = str.slice(0, 10);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    const err = new Error('Effective dates must use YYYY-MM-DD.');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return date;
}

function decimalValue(value, label, { allowZero = true } = {}) {
  const text = String(value ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text) || (!allowZero && /^0+(?:\.0{1,2})?$/.test(text))) {
    const err = new Error(`${label} must be a ${allowZero ? 'non-negative' : 'positive'} decimal amount.`);
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return text;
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
    String(getAttr(plain, 'registrationFee', 'registration_fee') ?? '0.00');

  const stripePriceId =
    getAttr(plain, 'stripePriceId', 'stripe_price_id') ?? null;

  const announcedAt =
    getAttr(plain, 'announcedAt', 'announced_at') ?? null;

  const effectiveFrom =
    getAttr(plain, 'effectiveFrom', 'effective_from') ?? null;

  const effectiveTo =
    getAttr(plain, 'effectiveTo', 'effective_to') ?? null;

  const history = parseHistory(getAttr(plain, 'history', 'history'));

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
    price: String(plain.price ?? '0.00'),
    registrationFee,
    registration_fee: registrationFee,
    currency: plain.currency || 'MMK',
    stripePriceId,
    stripe_price_id: stripePriceId,
    status: plain.status === 'inactive' ? 'inactive' : 'active',
    announced: Boolean(plain.announced),
    announced_at: announcedAt,
    announcedAt,
    effective_from: effectiveFrom,
    effectiveFrom,
    effective_to: effectiveTo,
    effectiveTo,
    history,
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
    const rawDuration = payload.duration_months ?? payload.durationMonths ?? payload.duration;
    const durationMonths = Number(rawDuration);
    const price = decimalValue(payload.price, 'Price', { allowZero: false });
    const rawRegFee =
      payload.registration_fee !== undefined
        ? payload.registration_fee
        : payload.registrationFee;
    const registrationFee = rawRegFee !== undefined
      ? decimalValue(rawRegFee, 'Registration fee')
      : '0.00';
    const facilities = parseFacilities(payload.facilities ?? payload.benefits);
    const rawStripePriceId =
      payload.stripe_price_id !== undefined
        ? payload.stripe_price_id
        : payload.stripePriceId;

    const rawEffectiveFrom =
      payload.effective_from !== undefined ? payload.effective_from : payload.effectiveFrom;
    const rawEffectiveTo =
      payload.effective_to !== undefined ? payload.effective_to : payload.effectiveTo;
    const effectiveFrom = normalizeDateOnly(rawEffectiveFrom);
    const effectiveTo = normalizeDateOnly(rawEffectiveTo);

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
    const now = new Date();
    const cleanRegFee = registrationFee;
    const currency = String(payload.currency || 'MMK').trim().toUpperCase();
    const status = payload.status === undefined ? 'inactive' : payload.status === 'active' ? 'active' : 'inactive';
    const isAnnounced = Boolean(payload.announced);
    const announcedAt = isAnnounced ? now : null;

    const initialHistory = appendHistory([], {
      action: 'created',
      at: now.toISOString(),
      current: {
        name,
        tier: tierRaw || null,
        duration_months: durationMonths,
        price,
        registration_fee: cleanRegFee,
        currency,
        effective_from: effectiveFrom,
        effective_to: effectiveTo,
        announced: isAnnounced ? 1 : 0,
        status,
      },
    });

    const data = {};
    setModelField(data, attrs, 'name', 'name', name);
    setModelField(data, attrs, 'tier', 'tier', tierRaw || null);
    setModelField(data, attrs, 'durationMonths', 'duration_months', durationMonths);
    setModelField(data, attrs, 'price', 'price', price);
    setModelField(data, attrs, 'registrationFee', 'registration_fee', cleanRegFee);
    setModelField(data, attrs, 'currency', 'currency', currency);
    setModelField(
      data,
      attrs,
      'stripePriceId',
      'stripe_price_id',
      rawStripePriceId ? String(rawStripePriceId).trim() : null
    );
    setModelField(data, attrs, 'status', 'status', status);
    setModelField(data, attrs, 'announced', 'announced', isAnnounced ? 1 : 0);
    setModelField(data, attrs, 'announcedAt', 'announced_at', announcedAt);
    setModelField(data, attrs, 'effectiveFrom', 'effective_from', effectiveFrom);
    setModelField(data, attrs, 'effectiveTo', 'effective_to', effectiveTo);
    setModelField(data, attrs, 'history', 'history', initialHistory);
    setModelField(data, attrs, 'facilities', 'facilities', facilities);

    const created = await MembershipPlan.create(data);
    return normalizePlan(created);
  },

  async update(id, payload = {}) {
    const transaction = await db.sequelize.transaction();
    try {
    const attrs = MembershipPlan.rawAttributes || {};
    const item = await MembershipPlan.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    const plain = item.get({ plain: true });
    const updates = {};
    const previous = {};
    const current = {};

    const trackChange = (camelKey, snakeKey, prevVal, nextVal) => {
      if (String(prevVal ?? '') !== String(nextVal ?? '')) {
        previous[snakeKey] = prevVal ?? null;
        current[snakeKey] = nextVal ?? null;
        setModelField(updates, attrs, camelKey, snakeKey, nextVal);
      }
    };

    if (payload.name !== undefined) {
      const name = String(payload.name).trim();
      if (!name) {
        const err = new Error('Plan name cannot be empty.');
        err.status = 400;
        throw err;
      }
      trackChange('name', 'name', plain.name, name);
    }

    if (payload.tier !== undefined) {
      const tier = String(payload.tier).trim() || null;
      trackChange('tier', 'tier', plain.tier, tier);
    }

    const hasDuration =
      payload.duration_months !== undefined || payload.durationMonths !== undefined || payload.duration !== undefined;
    if (hasDuration) {
      const rawDuration = payload.duration_months ?? payload.durationMonths ?? payload.duration;
      const durationMonths = Number(rawDuration);
      if (!Number.isFinite(durationMonths) || durationMonths < 1) {
        const err = new Error('Duration must be at least 1 month.');
        err.status = 400;
        throw err;
      }
      const prevDur = getAttr(plain, 'durationMonths', 'duration_months');
      trackChange('durationMonths', 'duration_months', prevDur, durationMonths);
    }

    if (payload.price !== undefined) {
      const price = decimalValue(payload.price, 'Price', { allowZero: false });
      trackChange('price', 'price', plain.price, price);
    }

    const hasRegFee =
      payload.registration_fee !== undefined || payload.registrationFee !== undefined;
    if (hasRegFee) {
      const rawRegFee =
        payload.registration_fee !== undefined
          ? payload.registration_fee
          : payload.registrationFee;
      const registrationFee = decimalValue(rawRegFee, 'Registration fee');
      const prevFee = getAttr(plain, 'registrationFee', 'registration_fee');
      trackChange('registrationFee', 'registration_fee', prevFee, registrationFee);
    }

    const hasStripePriceId =
      payload.stripe_price_id !== undefined || payload.stripePriceId !== undefined;
    if (hasStripePriceId) {
      const rawStripePriceId =
        payload.stripe_price_id !== undefined
          ? payload.stripe_price_id
          : payload.stripePriceId;
      const stripeVal = rawStripePriceId ? String(rawStripePriceId).trim() : null;
      const prevStripe = getAttr(plain, 'stripePriceId', 'stripe_price_id');
      trackChange('stripePriceId', 'stripe_price_id', prevStripe, stripeVal);
    }

    if (payload.currency !== undefined) {
      const currency = String(payload.currency || 'MMK').trim().toUpperCase();
      trackChange('currency', 'currency', plain.currency, currency);
    }

    if (payload.status !== undefined) {
      const status = payload.status === 'inactive' ? 'inactive' : 'active';
      trackChange('status', 'status', plain.status, status);
    }

    const hasEffectiveFrom =
      payload.effective_from !== undefined || payload.effectiveFrom !== undefined;
    if (hasEffectiveFrom) {
      const rawEffFrom =
        payload.effective_from !== undefined ? payload.effective_from : payload.effectiveFrom;
      const effFrom = normalizeDateOnly(rawEffFrom);
      const prevEffFrom = normalizeDateOnly(
        getAttr(plain, 'effectiveFrom', 'effective_from')
      );
      trackChange('effectiveFrom', 'effective_from', prevEffFrom, effFrom);
    }

    const hasEffectiveTo =
      payload.effective_to !== undefined || payload.effectiveTo !== undefined;
    if (hasEffectiveTo) {
      const rawEffTo =
        payload.effective_to !== undefined ? payload.effective_to : payload.effectiveTo;
      const effTo = normalizeDateOnly(rawEffTo);
      const prevEffTo = normalizeDateOnly(
        getAttr(plain, 'effectiveTo', 'effective_to')
      );
      trackChange('effectiveTo', 'effective_to', prevEffTo, effTo);
    }

    if (payload.announced !== undefined) {
      const nextAnnounced = Boolean(payload.announced) ? 1 : 0;
      const prevAnnounced = Boolean(plain.announced) ? 1 : 0;
      trackChange('announced', 'announced', prevAnnounced, nextAnnounced);

      const prevAnnouncedAt = getAttr(plain, 'announcedAt', 'announced_at');
      if (nextAnnounced === 1 && !prevAnnouncedAt) {
        const now = new Date();
        trackChange('announcedAt', 'announced_at', prevAnnouncedAt, now);
      }
    }

    if (payload.facilities !== undefined || payload.benefits !== undefined) {
      const nextFac = parseFacilities(payload.facilities ?? payload.benefits);
      const prevFac = parseFacilities(
        getAttr(plain, 'facilities', 'facilities') ??
          getAttr(plain, 'benefits', 'benefits')
      );
      if (JSON.stringify(prevFac) !== JSON.stringify(nextFac)) {
        previous.facilities = prevFac;
        current.facilities = nextFac;
        setModelField(updates, attrs, 'facilities', 'facilities', nextFac);
      }
    }

    const finalEffectiveFrom = updates.effective_from ?? getAttr(plain, 'effectiveFrom', 'effective_from');
    const finalEffectiveTo = updates.effective_to ?? getAttr(plain, 'effectiveTo', 'effective_to');
    if (finalEffectiveFrom && finalEffectiveTo && finalEffectiveTo < finalEffectiveFrom) {
      const err = new Error('Effective end date must not precede effective start date.');
      err.status = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    if (Object.keys(current).length > 0) {
      if (updates.duration_months !== undefined || updates.price !== undefined || updates.registration_fee !== undefined || updates.currency !== undefined) {
        const references = await db.Subscription.count({ where: { planId: id }, transaction, lock: transaction.LOCK.UPDATE });
        if (references > 0) {
          const err = new Error('A referenced membership plan cannot have its price, registration fee, duration, or currency changed.');
          err.status = 409;
          err.code = 'MEMBERSHIP_PLAN_MATERIAL_CHANGE_FORBIDDEN';
          throw err;
        }
      }
      const existingHistory = getAttr(plain, 'history', 'history');
      const nextHistory = appendHistory(existingHistory, {
        action: 'updated',
        at: new Date().toISOString(),
        previous,
        current,
      });
      setModelField(updates, attrs, 'history', 'history', nextHistory);
      await item.update(updates, { transaction });
    }
    await transaction.commit();
    return normalizePlan(item);
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },

  async announce(id) {
    const transaction = await db.sequelize.transaction();
    try {
    const attrs = MembershipPlan.rawAttributes || {};
    const item = await MembershipPlan.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    const plain = item.get({ plain: true });
    const now = new Date();
    const prevAnnounced = Boolean(plain.announced) ? 1 : 0;
    const prevAnnouncedAt = getAttr(plain, 'announcedAt', 'announced_at');
    const nextAnnouncedAt = prevAnnouncedAt || now;
    const existingHistory = getAttr(plain, 'history', 'history');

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

    await item.update(updates, { transaction });
    await transaction.commit();
    return normalizePlan(item);
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};

module.exports = membershipPlanService;
