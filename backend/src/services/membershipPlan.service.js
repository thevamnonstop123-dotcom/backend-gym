'use strict';

const db = require('../models');
const MembershipPlan = db.MembershipPlan;

function parseBenefits(value) {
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
  const plain = typeof record.toJSON === 'function' ? record.toJSON() : { ...record };
  const resolvedId = plain.planId ?? plain.id;
  return {
    ...plain,
    id: resolvedId,
    planId: resolvedId,
    duration: Number(plain.duration) || 1,
    price: Number(plain.price) || 0,
    registrationFee: Number(plain.registrationFee) || 0,
    currency: plain.currency || 'MMK',
    status: plain.status === 'inactive' ? 'inactive' : 'active',
    announced: Boolean(plain.announced),
    benefits: parseBenefits(plain.benefits)
  };
}

const membershipPlanService = {
  async getAll(filters = {}) {
    const where = {};
    if (filters.tier && filters.tier !== 'All') {
      where.tier = filters.tier;
    }
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.announced !== undefined) {
      where.announced = filters.announced === true || filters.announced === 'true';
    }

    const rows = await MembershipPlan.findAll({
      where,
      order: [['planId', 'DESC']]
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

  async create(payload) {
    const name = String(payload.name || '').trim();
    const tier = String(payload.tier || '').trim();
    const duration = Number(payload.duration);
    const price = Number(payload.price);
    const registrationFee =
      payload.registrationFee !== undefined ? Number(payload.registrationFee) : 0;
    const benefits = parseBenefits(payload.benefits ?? payload.facilities);

    if (!name) {
      const err = new Error('Plan name is required.');
      err.status = 400;
      throw err;
    }
    if (!tier) {
      const err = new Error('Tier is required.');
      err.status = 400;
      throw err;
    }
    if (!Number.isFinite(duration) || duration < 1) {
      const err = new Error('Duration must be at least 1 month.');
      err.status = 400;
      throw err;
    }
    if (!Number.isFinite(price) || price < 1) {
      const err = new Error('Price must be greater than 0.');
      err.status = 400;
      throw err;
    }

    const created = await MembershipPlan.create({
      name,
      tier,
      duration,
      price,
      registrationFee: Number.isFinite(registrationFee) && registrationFee >= 0 ? registrationFee : 0,
      currency: String(payload.currency || 'MMK').trim().toUpperCase(),
      status: payload.status === 'inactive' ? 'inactive' : 'active',
      announced: false,
      benefits
    });

    return normalizePlan(created);
  },

  async update(id, payload) {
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
      updates.name = name;
    }

    if (payload.tier !== undefined) {
      const tier = String(payload.tier).trim();
      if (!tier) {
        const err = new Error('Tier cannot be empty.');
        err.status = 400;
        throw err;
      }
      updates.tier = tier;
    }

    if (payload.duration !== undefined) {
      const duration = Number(payload.duration);
      if (!Number.isFinite(duration) || duration < 1) {
        const err = new Error('Duration must be at least 1 month.');
        err.status = 400;
        throw err;
      }
      updates.duration = duration;
    }

    if (payload.price !== undefined) {
      const price = Number(payload.price);
      if (!Number.isFinite(price) || price < 1) {
        const err = new Error('Price must be greater than 0.');
        err.status = 400;
        throw err;
      }
      updates.price = price;
    }

    if (payload.registrationFee !== undefined) {
      const registrationFee = Number(payload.registrationFee);
      if (!Number.isFinite(registrationFee) || registrationFee < 0) {
        const err = new Error('Registration fee cannot be negative.');
        err.status = 400;
        throw err;
      }
      updates.registrationFee = registrationFee;
    }

    if (payload.currency !== undefined) {
      updates.currency = String(payload.currency || 'MMK').trim().toUpperCase();
    }

    if (payload.status !== undefined) {
      updates.status = payload.status === 'inactive' ? 'inactive' : 'active';
    }

    if (payload.announced !== undefined) {
      updates.announced = Boolean(payload.announced);
    }

    if (payload.benefits !== undefined || payload.facilities !== undefined) {
      updates.benefits = parseBenefits(payload.benefits ?? payload.facilities);
    }

    await item.update(updates);
    return normalizePlan(item);
  },

  async announce(id) {
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    await item.update({ announced: true });
    return normalizePlan(item);
  },

  async remove(id) {
    const item = await MembershipPlan.findByPk(id);
    if (!item) {
      const err = new Error('Membership plan not found.');
      err.status = 404;
      throw err;
    }

    await item.destroy();
    return { deleted: true, id: item.planId ?? id };
  }
};

module.exports = membershipPlanService;