# Member, Membership, Daily Pass, Payment & Lifecycle Code

Collected from the current project source files.

## src/models/member.model.js

```javascript
"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Member",
    {
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      member_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: "members_member_code_unique",
      },
      full_name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      image: { type: DataTypes.TEXT("long"), allowNull: true },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: "members_email_unique",
      },
      phone: { type: DataTypes.STRING(30), allowNull: false },
      stripe_customer_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: "members_stripe_customer_id_unique",
      },
      status: {
        type: DataTypes.ENUM("active", "inactive", "blocked"),
        allowNull: false,
        defaultValue: "active",
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      previous_names: {
        type: DataTypes.JSON,
        allowNull: true },
      previous_phones: {
        type: DataTypes.JSON,
        allowNull: true },
      updated_by: {
        type: DataTypes.STRING(50),
        allowNull: true },
        credit_balance: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
    },
    { tableName: "members", timestamps: false },
    
  );
```

## src/models/membershipPlan.model.js

```javascript
'use strict';

module.exports = (sequelize, DataTypes) => {
  const MembershipPlan = sequelize.define(
    'MembershipPlan',
    {
      plan_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      tier: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      duration_months: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      stripe_price_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'inactive',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'membership_plans',
      timestamps: false,
    }
  );

  return MembershipPlan;
};
```

## src/models/dailyPass.model.js

```javascript
'use strict';

module.exports = (sequelize, DataTypes) => {
  const DailyPass = sequelize.define(
    'DailyPass',
    {
      daily_pass_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      tier: {
        type: DataTypes.ENUM('express', 'standard', 'premium'),
        allowNull: false,
        unique: true,
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'inactive',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'daily_passes',
      timestamps: false,
    }
  );

  return DailyPass;
};
```

## src/models/payment.model.js

```javascript
"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Payment",
    {
      payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: "payments_receipt_no_unique",
      },
      payment_type: {
        type: DataTypes.ENUM("membership", "registration", "daily", "class"),
        allowNull: false,
        defaultValue: "membership",
      },
      member_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      guest_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      subscription_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      daily_pass_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      item_name_snapshot: { type: DataTypes.STRING(150), allowNull: true },
      base_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      promo_code_snapshot: { type: DataTypes.STRING(50), allowNull: true },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      paid_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      payment_method: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      reference_id: { type: DataTypes.STRING(100), allowNull: true },
      stripe_invoice_id: { type: DataTypes.STRING(120), allowNull: true },
      stripe_payment_intent_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      receipt_printed: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      paid_at: { type: DataTypes.DATE, allowNull: true },
      status: {
        type: DataTypes.ENUM("pending", "partial", "paid", "failed", "refunded"),
        allowNull: false,
        defaultValue: "pending",
      },
      created_by_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      created_by_name: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      created_by_role: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      verification_status: {
        type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'),
        allowNull: false,
        defaultValue: 'pending',
      },
      verified_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      verified_by_name: { type: DataTypes.STRING(150), allowNull: true },
      verified_at: { type: DataTypes.DATE, allowNull: true },
      rejected_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      rejected_at: { type: DataTypes.DATE, allowNull: true },
      verification_note: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: { type: DataTypes.DATE, allowNull: true },
      remaining_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      payment_proof_url: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      settled_from_payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      settled_from_receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      mobile_provider: { type: DataTypes.STRING(30), allowNull: true },
      pending_registration_data: { type: DataTypes.JSON, allowNull: true },
    },
    { tableName: "payments", timestamps: false },
  );
```

## src/models/subscription.model.js

```javascript
"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Subscription",
    {
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      subscription_code: {
        type: DataTypes.STRING(30),
        allowNull: true,
        unique: true,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      plan_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      promotion_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      plan_name_snapshot: { type: DataTypes.STRING(100), allowNull: true },
      duration_months_snapshot: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      base_price_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      registration_fee_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      promo_code_snapshot: { type: DataTypes.STRING(50), allowNull: true },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      final_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      billing_provider: {
        type: DataTypes.ENUM("stripe", "manual"),
        allowNull: false,
        defaultValue: "stripe",
      },
      stripe_subscription_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: "subscriptions_stripe_subscription_id_unique",
      },
      stripe_customer_id: { type: DataTypes.STRING(100), allowNull: true },
      switched_to_subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      bonus_days: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      start_date: { type: DataTypes.DATE, allowNull: true },
      end_date: { type: DataTypes.DATE, allowNull: true },
      trial_ends_at: { type: DataTypes.DATE, allowNull: true },
      canceled_at: { type: DataTypes.DATE, allowNull: true },
      last_paid_date: { type: DataTypes.DATEONLY, allowNull: true },
      last_receipt_no: { type: DataTypes.STRING(50), allowNull: true },
      renewal_history: { type: DataTypes.JSON, allowNull: true },
      status: {
        type: DataTypes.ENUM("active", "inactive", "cancel", "switched"),
        allowNull: false,
        defaultValue: "active",
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "subscriptions", timestamps: false },
  );
```

## src/models/paymentVerificationLog.model.js

```javascript
'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('PaymentVerificationLog', {
  log_id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  payment_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  action: { type: DataTypes.ENUM('verify', 'reject', 'flag', 'bulk_verify', 'recheck_on_settle'), allowNull: false },
  from_status: { type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: true },
  to_status: { type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: false },
  note: { type: DataTypes.TEXT, allowNull: true },
  actor_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  actor_name: { type: DataTypes.STRING(150), allowNull: true },
  actor_role: { type: DataTypes.STRING(40), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('CURRENT_TIMESTAMP') },
}, { tableName: 'payment_verification_logs', timestamps: false });
```

## src/services/member.service.js

```javascript
'use strict';

const { Op } = require('sequelize');
const db = require('../models');

const { sequelize, Member, Subscription, Payment } = db;

function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}

const ALLOWED_STATUSES = [
  'active',
  'inactive',
  'blocked',
  'expired',
  'suspended',
];

async function listMembersService({ status, q, page = 1, limit = 50 } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = String(status).toLowerCase();
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { member_code: { [Op.like]: term } },
      { full_name: { [Op.like]: term } },
      { phone: { [Op.like]: term } },
      { email: { [Op.like]: term } },
    ];
  }

  const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  const { rows, count } = await Member.findAndCountAll({
    where,
    include: [
      {
        model: Subscription,
        as: 'subscriptions',
        separate: true,
        limit: 1,
        order: [
          ['end_date', 'DESC'],
          ['subscription_id', 'DESC'],
        ],
      },
    ],
    order: [['member_id', 'DESC']],
    limit: safeLimit,
    offset,
    distinct: true,
  });

  return {
    data: rows,
    total: count,
    page: safePage,
    limit: safeLimit,
  };
}

async function getMemberByIdService(memberId) {
  const member = await Member.findByPk(memberId, {
    include: [
      {
        model: Subscription,
        as: 'subscriptions',
        separate: true,
        order: [['subscription_id', 'DESC']],
      },
      {
        model: Payment,
        as: 'payments',
        separate: true,
        order: [['payment_id', 'DESC']],
      },
    ],
  });

  if (!member) {
    const err = new Error('Member not found.');
    err.statusCode = 404;
    throw err;
  }

  return member;
}

async function updateMemberProfileService(memberId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const member = await Member.findByPk(memberId, { transaction: tx });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }

    const updates = {
      updated_at: new Date(),
    };

    if (input.full_name !== undefined) {
      const cleanName = normalizeEmptyToNull(input.full_name);
      if (!cleanName) {
        const err = new Error('full_name cannot be empty.');
        err.statusCode = 400;
        throw err;
      }
      if (member.full_name && member.full_name !== cleanName) {
        const prevNames = new Set(
          Array.isArray(member.previous_names) ? member.previous_names : []
        );
        prevNames.add(member.full_name);
        updates.previous_names = Array.from(prevNames);
      }
      updates.full_name = cleanName;
    }

    if (input.phone !== undefined) {
      const cleanPhone = normalizeEmptyToNull(input.phone);
      if (!cleanPhone) {
        const err = new Error('phone cannot be empty.');
        err.statusCode = 400;
        throw err;
      }
      if (member.phone && member.phone !== cleanPhone) {
        const prevPhones = new Set(
          Array.isArray(member.previous_phones) ? member.previous_phones : []
        );
        prevPhones.add(member.phone);
        updates.previous_phones = Array.from(prevPhones);
      }
      updates.phone = cleanPhone;
    }

    if (input.email !== undefined) {
      updates.email = normalizeEmptyToNull(input.email);
    }

    if (input.image !== undefined || input.profile_image_url !== undefined) {
      const rawImg =
        input.image !== undefined ? input.image : input.profile_image_url;
      updates.image = normalizeEmptyToNull(rawImg);
    }

    if (input.updated_by !== undefined) {
      updates.updated_by = normalizeEmptyToNull(input.updated_by);
    }

    if (input.status !== undefined) {
      const nextStatus = String(input.status).toLowerCase();
      if (!ALLOWED_STATUSES.includes(nextStatus)) {
        const err = new Error('Invalid member status.');
        err.statusCode = 400;
        throw err;
      }
      updates.status = nextStatus;
    }

    await member.update(updates, { transaction: tx });
    await tx.commit();
    return member;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function updateMemberStatusService(memberId, status) {
  const nextStatus = String(status || '').toLowerCase();
  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const member = await Member.findByPk(memberId);
  if (!member) {
    const err = new Error('Member not found.');
    err.statusCode = 404;
    throw err;
  }

  await member.update({ status: nextStatus, updated_at: new Date() });
  return member;
}

module.exports = {
  listMembersService,
  getMemberByIdService,
  updateMemberProfileService,
  updateMemberStatusService,
};
```

## src/services/membershipPlan.service.js

```javascript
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
      // Comma-separated string á€–á€¼á€…á€ºá€”á€±á€›á€„á€º á€á€½á€²á€šá€°á€™á€šá€º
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

function decimalValue(value, label, { allowZero = true } = {}) {
  const text = String(value ?? '').trim();
  if (
    !/^\d+(?:\.\d{1,2})?$/.test(text) ||
    (!allowZero && /^0+(?:\.0{1,2})?$/.test(text))
  ) {
    const err = new Error(
      `${label} must be a ${allowZero ? 'non-negative' : 'positive'} decimal amount.`
    );
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return text;
}

function normalizePlan(record) {
  if (!record) return null;
  const plain =
    typeof record.get === 'function'
      ? record.get({ plain: true })
      : typeof record.toJSON === 'function'
        ? record.toJSON()
        : { ...record };

  const {
    effective_from: _effFromSnake,
    effectiveFrom: _effFromCamel,
    effective_to: _effToSnake,
    effectiveTo: _effToCamel,
    ...cleanPlain
  } = plain;

  const resolvedId =
    getAttr(plain, 'planId', 'plan_id') ?? getAttr(plain, 'id', 'id');

  const durationMonths =
    Number(getAttr(plain, 'durationMonths', 'duration_months') ?? plain.duration) || 1;

  const stripePriceId =
    getAttr(plain, 'stripePriceId', 'stripe_price_id') ?? null;

  const announcedAt =
    getAttr(plain, 'announcedAt', 'announced_at') ?? null;

  const history = parseHistory(getAttr(plain, 'history', 'history'));

  const rawFacilities =
    getAttr(plain, 'facilities', 'facilities') ??
    getAttr(plain, 'benefits', 'benefits');

  const facilities = parseFacilities(rawFacilities);

  return {
    ...cleanPlain,
    id: resolvedId,
    planId: resolvedId,
    plan_id: resolvedId,
    name: plain.name,
    tier: plain.tier ?? null,
    duration: durationMonths,
    duration_months: durationMonths,
    price: String(plain.price ?? '0.00'),
    stripePriceId,
    stripe_price_id: stripePriceId,
    status: plain.status === 'inactive' ? 'inactive' : 'active',
    announced: Boolean(plain.announced),
    announced_at: announcedAt,
    announcedAt,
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
    if (filters.announced !== undefined && filters.announced !== null) {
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

    const now = new Date();
    const status =
      payload.status === undefined
        ? 'inactive'
        : payload.status === 'active'
          ? 'active'
          : 'inactive';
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
        announced: isAnnounced ? 1 : 0,
        status,
      },
    });

    const data = {};
    setModelField(data, attrs, 'name', 'name', name);
    setModelField(data, attrs, 'tier', 'tier', tierRaw || null);
    setModelField(data, attrs, 'durationMonths', 'duration_months', durationMonths);
    setModelField(data, attrs, 'price', 'price', price);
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
    setModelField(data, attrs, 'history', 'history', initialHistory);
    setModelField(data, attrs, 'facilities', 'facilities', facilities);

    const created = await MembershipPlan.create(data);
    return normalizePlan(created);
  },

  async update(id, payload = {}) {
    const transaction = await db.sequelize.transaction();
    try {
      const attrs = MembershipPlan.rawAttributes || {};
      const item = await MembershipPlan.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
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
        payload.duration_months !== undefined ||
        payload.durationMonths !== undefined ||
        payload.duration !== undefined;
      if (hasDuration) {
        const rawDuration =
          payload.duration_months ?? payload.durationMonths ?? payload.duration;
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

      if (payload.status !== undefined) {
        const status = payload.status === 'inactive' ? 'inactive' : 'active';
        trackChange('status', 'status', plain.status, status);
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

      if (Object.keys(current).length > 0) {
        if (
          updates.duration_months !== undefined ||
          updates.price !== undefined
        ) {
          const references = await db.Subscription.count({
            where: { plan_id: id },
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          if (references > 0) {
            const err = new Error(
              'A referenced membership plan cannot have its price or duration changed.'
            );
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
      const item = await MembershipPlan.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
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
```

## src/services/dailyPassPlan.service.js

```javascript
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
      // Comma-separated string á€–á€¼á€…á€ºá€”á€±á€›á€„á€º á€á€½á€²á€šá€°á€™á€šá€º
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
  const history = parseHistory(getAttr(plain, 'history', 'history'));
  const apiFields = { ...plain };

  const facilitiesValue = Array.isArray(plain.facilities)
    ? plain.facilities
    : (plain.facilities ?? []);

  return {
    ...apiFields,
    id: resolvedId,
    dailyPassId: resolvedId,
    daily_pass_id: resolvedId,
    tier: plain.tier,
    name: plain.tier,
    // Sequelize returns DECIMAL as a string; retain it exactly for API users.
    price: String(plain.price ?? '0.00'),
    facilities: facilitiesValue,
    status: plain.status || 'active',
    announced: Boolean(plain.announced),
    announced_at: announcedAt,
    announcedAt,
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
  const facilities = normalizeFacilities(data.facilities);
  const status = normalizeStatus(data.status) || 'inactive';
  const isAnnounced = data.announced !== undefined ? Boolean(data.announced) : false;
  const announcedAt = isAnnounced ? now : null;

  const initialHistory = appendHistory([], {
    action: 'created',
    at: now.toISOString(),
    current: {
      tier,
      price,
      facilities: facilities ?? [],
      status,
      announced: isAnnounced ? 1 : 0,
      announced_at: announcedAt,
    },
  });

  const payload = {};
  setModelField(payload, modelAttributes, 'tier', 'tier', tier);
  setModelField(payload, modelAttributes, 'price', 'price', price);

  if (facilities !== undefined) {
    setModelField(payload, modelAttributes, 'facilities', 'facilities', facilities);
  }

  setModelField(payload, modelAttributes, 'status', 'status', status);
  setModelField(payload, modelAttributes, 'announced', 'announced', isAnnounced ? 1 : 0);
  setModelField(payload, modelAttributes, 'announcedAt', 'announced_at', announcedAt);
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
    if (payload.tier !== undefined || payload.price !== undefined) {
      const paymentCount = await db.Payment.count({ where: { daily_pass_id: planId }, transaction, lock: transaction.LOCK.UPDATE });
      if (paymentCount > 0) {
        const conflictErr = new Error('A referenced daily pass cannot have its tier or price changed.');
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
```

## src/services/dailyPass.service.js

```javascript
'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { expireDailyPassGuests } = require('./guest-status.service');

const { sequelize, DailyPass, Guest, Payment } = db;

const ALLOWED_PASS_STATUSES = ['active', 'inactive', 'blocked'];

async function listDailyPassesService({ status, visit_date, q } = {}) {
  await expireDailyPassGuests();
  const where = {};
  const normalizedStatus = status ? String(status).toLowerCase() : null;
  const guestStatusFilter = ALLOWED_PASS_STATUSES.includes(normalizedStatus);

  if (normalizedStatus && normalizedStatus !== 'all') {
    if (guestStatusFilter) {
      where['$guest.status$'] = normalizedStatus;
    } else {
      where.status = normalizedStatus;
    }
  }

  if (visit_date) {
    const start = new Date(`${visit_date}T00:00:00.000Z`);
    const end = new Date(`${visit_date}T23:59:59.999Z`);
    where.created_at = { [Op.between]: [start, end] };
  }

  const transactions = await Payment.findAll({
    attributes: ['payment_id', 'receipt_no', 'payment_type', 'guest_id', 'daily_pass_id', 'item_name_snapshot', 'amount', 'payment_method', 'reference_id', 'paid_at', 'status', 'verification_status', 'verified_by_name', 'verified_at', 'created_by_user_id','created_by_name', 'created_by_role', 'created_at'],
    include: [
      {
        model: Guest,
        as: 'guest',
        attributes: ['guestId', 'fullName', 'phone', 'guestType', 'status', 'activeUntil', 'visitCount', 'lastVisitedAt'],
        required: Boolean(q) || guestStatusFilter,
      },
      {
        model: DailyPass,
        as: 'dailyPass',
        attributes: ['daily_pass_id', 'tier', 'price'],
        required: false,
      },
    ],
    where: {
      ...where,
      payment_type: 'daily',
      ...(q ? {
        [Op.or]: [
          { receipt_no: { [Op.like]: `%${String(q).trim()}%` } },
          { item_name_snapshot: { [Op.like]: `%${String(q).trim()}%` } },
          { '$guest.fullName$': { [Op.like]: `%${String(q).trim()}%` } },
          { '$guest.phone$': { [Op.like]: `%${String(q).trim()}%` } },
        ],
      } : {}),
    },
    order: [['payment_id', 'DESC']],
  });

  return transactions.map((payment) => {
    const row = payment.get({ plain: true });
    return {
      ...row,
      created_by: row.created_by_name || row.created_by_role || null,
      id: row.payment_id,
      daily_pass_id: row.payment_id,
      payment_id: row.payment_id,
      receipt_no: row.receipt_no,
      plan_id: row.daily_pass_id,
      pass_name: row.item_name_snapshot || row.dailyPass?.tier || 'Daily Pass',
      guest_name: row.guest?.fullName || null,
      guest_phone: row.guest?.phone || null,
      full_name: row.guest?.fullName || null,
      phone: row.guest?.phone || null,
      visit_date: row.created_at,
      guest_status: row.guest?.status || null,
      active_until: row.guest?.activeUntil || null,
      payment_status: row.status,
      status: row.guest?.status || row.status,
    };
  });
}

async function getDailyPassByIdService(dailyPassId) {
  await expireDailyPassGuests();
  const pass = await Payment.findOne({
    where: { payment_id: dailyPassId, payment_type: 'daily' },
    include: [
      { model: Guest, as: 'guest', required: false },
      { model: DailyPass, as: 'dailyPass', required: false },
    ],
  });

  if (!pass) {
    const err = new Error('Daily pass record not found.');
    err.statusCode = 404;
    throw err;
  }

  const row = pass.get({ plain: true });
  return {
    ...row,
    created_by: row.created_by_name || row.created_by_role || null,
    id: row.payment_id,
    daily_pass_id: row.payment_id,
    payment_id: row.payment_id,
    receipt_no: row.receipt_no,
    plan_id: row.daily_pass_id,
    pass_name: row.item_name_snapshot || row.dailyPass?.tier || 'Daily Pass',
    guest_name: row.guest?.fullName || null,
    guest_phone: row.guest?.phone || null,
    full_name: row.guest?.fullName || null,
    phone: row.guest?.phone || null,
    visit_date: row.created_at,
    guest_status: row.guest?.status || null,
    active_until: row.guest?.activeUntil || null,
    payment_status: row.status,
    status: row.guest?.status || row.status,
  };
}

async function updateDailyPassStatusService(dailyPassId, input = {}) {
  const nextStatus = String(input.status || '').toLowerCase();
  if (!ALLOWED_PASS_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid guest status. Allowed values: ${ALLOWED_PASS_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({
      where: { payment_id: dailyPassId, payment_type: 'daily' },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!payment) {
      const err = new Error('Daily pass record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!payment.guest_id) {
      const err = new Error('This daily pass record has no linked guest.');
      err.statusCode = 400;
      throw err;
    }

    const guest = await Guest.findByPk(payment.guest_id, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!guest) {
      const err = new Error('Guest record not found.');
      err.statusCode = 404;
      throw err;
    }

    await guest.update({ status: nextStatus }, { transaction: tx });
    await tx.commit();
    const paymentRow =
      typeof payment.get === 'function' ? payment.get({ plain: true }) : payment;
    const guestRow =
      typeof guest.toJSON === 'function' ? guest.toJSON() : guest;
    return {
      ...paymentRow,
      guest: guestRow,
      guest_status: guestRow.status,
      active_until: guestRow.activeUntil || guestRow.active_until || null,
      payment_status: paymentRow.status,
      status: guestRow.status,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function checkInDailyPassService(dailyPassId) {
  const tx = await sequelize.transaction();
  try {
    const pass = await DailyPass.findByPk(dailyPassId, { transaction: tx });
    if (!pass) {
      const err = new Error('Daily pass record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (pass.status === 'cancelled') {
      const err = new Error('Cancelled daily pass cannot be checked in.');
      err.statusCode = 400;
      throw err;
    }

    await pass.update(
      {
        status: 'used',
        checked_in_at: pass.checked_in_at || new Date(),
      },
      { transaction: tx }
    );

    await tx.commit();
    return pass;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  listDailyPassesService,
  getDailyPassByIdService,
  updateDailyPassStatusService,
  checkInDailyPassService,
};
```

## src/services/payment.service.js

```javascript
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
const { toMyanmarDateOnly } = require('../utils/dateTime');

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

function serializePaymentRow(row) {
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

  return {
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
}

async function createPaymentRecord(payload, externalTx = null) {
  const ownTx = !externalTx;
  const tx = externalTx || (await sequelize.transaction());

  try {
    const baseAmount = Math.max(
      0,
      roundMoney(payload.base_amount_snapshot ?? payload.amount)
    );
    const discountAmount = Math.max(
      0,
      roundMoney(payload.discount_amount_snapshot ?? 0)
    );
    const netTotal = Math.max(0, roundMoney(baseAmount - discountAmount));

    const requestedPaid =
      payload.paid_amount_snapshot !== undefined &&
      payload.paid_amount_snapshot !== null
        ? Math.max(0, roundMoney(payload.paid_amount_snapshot))
        : Math.max(0, roundMoney(payload.amount));

    const effectivePaid = Math.min(
      netTotal > 0 ? netTotal : requestedPaid,
      requestedPaid
    );
    const remainingAmount =
      payload.remaining_amount !== undefined && payload.remaining_amount !== null
        ? Math.max(0, roundMoney(payload.remaining_amount))
        : Math.max(0, roundMoney(netTotal - effectivePaid));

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

    // 0 MMK credit-covered Plan Switch (status: 'paid') á€™á€¾á€¬á€œá€Šá€ºá€¸ paid_at á€™á€¾á€á€ºá€á€™á€ºá€¸á€€á€»á€”á€ºá€¡á€±á€¬á€„á€º á€‘á€¬á€¸á€™á€šá€º
    const resolvedPaidAt =
      payload.paid_at !== undefined
        ? payload.paid_at
        : effectivePaid > 0 || resolvedStatus === 'paid'
          ? new Date()
          : null;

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
        status: resolvedStatus,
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

async function checkoutDailyPassService(input) {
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
      ? await DailyPass.findByPk(plan_id, { transaction: tx })
      : null;
    if (!plan || plan.status !== 'active' || !plan.announced) {
      const err = new Error('The selected daily pass plan is unavailable.');
      err.statusCode = 400;
      throw err;
    }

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
      });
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
      tx
    );

    if (promotion && promoCalc.promotionId && resolvedStatus === 'paid') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      payment: serializePaymentRow({
        ...payment.toJSON(),
        guest: guest?.toJSON?.() || null,
      }),
      guest: guest?.toJSON?.() || null,
      daily_pass_id: dailyPassId,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function listPaymentsService({ payment_type, status, q } = {}) {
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

  return payments.map(serializePaymentRow);
}

async function settlePartialPaymentService(paymentId, input = {}) {
  const tx = await sequelize.transaction();
  const resolvedActor = actor || input?.actor || null;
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

      const startDate = now;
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
        paid_at:
          nextRemaining === 0 ? original.paid_at || now : original.paid_at,
      },
      { transaction: tx }
    );

    await tx.commit();
    return {
      original_payment: serializePaymentRow(original),
      settlement_payment: serializePaymentRow(settlementPayment),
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

async function markReceiptPrintedService(identifier) {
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

    await payment.update(
      { receipt_printed: 1},
      { transaction: tx }
    );
    await tx.commit();
    return serializePaymentRow(payment);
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
```

## src/services/paymentVerification.service.js

```javascript
'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { Payment, PaymentVerificationLog, sequelize } = db;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function actorFields(actor = {}) {
  return {
    actor_user_id: actor.user_id ?? actor.userId ?? null,
    actor_name: actor.name ?? actor.full_name ?? actor.fullName ?? actor.email ?? null,
    actor_role: typeof actor.role === 'string' ? actor.role : actor.role?.name ?? null,
  };
}

async function getQueue(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  const where = {};
  const status = String(query.verification_status || query.status || 'pending,flagged').split(',').map((v) => v.trim()).filter(Boolean);
  if (status.length) where.verification_status = status.length === 1 ? status[0] : { [Op.in]: status };
  if (query.payment_type) where.payment_type = query.payment_type;
  if (query.payment_method) where.payment_method = query.payment_method;
  if (String(query.include_settlements).toLowerCase() === 'false') where.settled_from_payment_id = null;
  const from = query.date_from && new Date(`${query.date_from}T00:00:00.000Z`);
  const to = query.date_to && new Date(`${query.date_to}T23:59:59.999Z`);
  if (from || to) where.created_at = { ...(from ? { [Op.gte]: from } : {}), ...(to ? { [Op.lte]: to } : {}) };
  if (query.q) {
    const term = `%${String(query.q).trim()}%`;
    where[Op.or] = [
      { receipt_no: { [Op.like]: term } }, { reference_id: { [Op.like]: term } },
      { item_name_snapshot: { [Op.like]: term } }, { created_by_name: { [Op.like]: term } },
      { verification_note: { [Op.like]: term } },
    ];
  }
  const result = await Payment.findAndCountAll({ where, order: [['created_at', 'DESC'], ['payment_id', 'DESC']], limit, offset: (page - 1) * limit });
  return { data: result.rows, total: result.count, page, limit, total_pages: Math.ceil(result.count / limit) };
}

async function getSummary() {
  const statuses = ['pending', 'flagged', 'rejected', 'verified'];
  const counts = await Promise.all(statuses.map((verification_status) => Payment.count({ where: { verification_status } })));
  const pendingRows = await Payment.findAll({ attributes: ['amount', 'remaining_amount'], where: { verification_status: { [Op.in]: ['pending', 'flagged'] } }, raw: true });
  const pendingAmount = pendingRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return { ...Object.fromEntries(statuses.map((status, i) => [status, counts[i]])), pending_amount: pendingAmount };
}

async function changeStatus(identifier, nextStatus, note, actor, action = nextStatus) {
  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({ where: { [Op.or]: [
      { payment_id: /^\d+$/.test(String(identifier)) ? Number(identifier) : -1 },
      { receipt_no: String(identifier) },
    ] }, transaction: tx, lock: tx.LOCK.UPDATE });
    if (!payment) throw httpError('Payment record not found.', 404);
    if (payment.verification_status === 'verified') throw httpError('Verified payment cannot be changed.', 409);
    if (payment.verification_status === nextStatus) throw httpError(`Payment is already ${nextStatus}.`, 409);
    const previousStatus = payment.verification_status;
    const now = new Date();
    const update = { verification_status: nextStatus, verification_note: note || null, updated_at: now };
    if (nextStatus === 'verified') Object.assign(update, { verified_by_user_id: actor?.userId ?? actor?.user_id ?? null, verified_by_name: actor?.name ?? actor?.email ?? null, verified_at: now, rejected_by_user_id: null, rejected_at: null });
    if (nextStatus === 'rejected') Object.assign(update, { rejected_by_user_id: actor?.userId ?? actor?.user_id ?? null, rejected_at: now });
    await payment.update(update, { transaction: tx });
    await PaymentVerificationLog.create({
      payment_id: payment.payment_id,
      action,
      from_status: previousStatus,
      to_status: nextStatus,
      note: note || null,
      ...actorFields(actor),
    }, { transaction: tx });
    await tx.commit();
    return payment;
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}

async function bulkVerify(identifiers, actor) {
  if (!Array.isArray(identifiers) || identifiers.length < 1 || identifiers.length > 100) throw httpError('payment_ids must contain 1 to 100 identifiers.', 400);
  const tx = await sequelize.transaction();
  const results = [];
  try {
    for (const identifier of [...new Set(identifiers.map(String))]) {
      const payment = await Payment.findOne({ where: { [Op.or]: [
        { payment_id: /^\d+$/.test(identifier) ? Number(identifier) : -1 },
        { receipt_no: identifier },
      ] }, transaction: tx, lock: tx.LOCK.UPDATE });
      if (!payment) {
        results.push({ identifier, status: 'not_found' });
        continue;
      }
      if (payment.verification_status === 'verified') {
        results.push({ identifier, status: 'skipped_conflict', message: 'Payment is already verified.' });
        continue;
      }
      const previousStatus = payment.verification_status;
      const now = new Date();
      await payment.update({
        verification_status: 'verified',
        verification_note: null,
        verified_by_user_id: actor?.userId ?? actor?.user_id ?? null,
        verified_by_name: actor?.name ?? actor?.email ?? null,
        verified_at: now,
        rejected_by_user_id: null,
        rejected_at: null,
        updated_at: now,
      }, { transaction: tx });
      await PaymentVerificationLog.create({
        payment_id: payment.payment_id,
        action: 'bulk_verify',
        from_status: previousStatus,
        to_status: 'verified',
        ...actorFields(actor),
      }, { transaction: tx });
      results.push({ identifier, status: 'verified', payment });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
  return { results, total: results.length };
}

module.exports = { getQueue, getSummary, changeStatus, bulkVerify };
```

## src/services/subscription.service.js

```javascript
'use strict';

const { Op, fn, col, where: sqlWhere } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const {
  generateCode,
  nextSharedSequenceNumber,
} = require('../utils/codeGenerator');
const { toMyanmarDateOnly } = require('../utils/dateTime');

const {
  sequelize,
  Subscription,
  Member,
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

function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  if (Number.isNaN(d.getTime())) return new Date();
  d.setUTCDate(d.getUTCDate() + Math.max(0, parseInt(days || 0, 10)));
  return d;
}

function getMyanmarDateIso(dateObj = new Date()) {
  if (typeof toMyanmarDateOnly === 'function') {
    return toMyanmarDateOnly(dateObj);
  }
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
}

const ALLOWED_SUB_STATUSES = [
  'active',
  'inactive',
  'cancel',
  'cancelled',
  'expired',
  'switched',
  'paused',
  'pending',
];

function normalizeSubStatusInput(rawStatus) {
  const s = String(rawStatus || '').toLowerCase().trim();
  if (s === 'cancelled' || s === 'canceled') return 'cancel';
  return s;
}

async function expireElapsedSubscriptions(tx = null) {
  if (!Subscription) return 0;

  const todayMmStr = getMyanmarDateIso(new Date());

  const [updatedCount] = await Subscription.update(
    {
      status: 'inactive',
    },
    {
      where: {
        status: 'active',
        [Op.and]: [
          sqlWhere(fn('DATE', col('end_date')), {
            [Op.lt]: todayMmStr,
          }),
        ],
      },
      transaction: tx,
    }
  );

  return updatedCount;
}

async function listSubscriptionsService({ status, member_id, q } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = normalizeSubStatusInput(status);
  }

  if (member_id) {
    where.member_id = member_id;
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { plan_name_snapshot: { [Op.like]: term } },
      { promo_code_snapshot: { [Op.like]: term } },
      { stripe_subscription_id: { [Op.like]: term } },
      { '$member.full_name$': { [Op.like]: term } },
      { '$member.member_code$': { [Op.like]: term } },
      { '$member.phone$': { [Op.like]: term } },
    ];
  }

  const subscriptions = await Subscription.findAll({
    where,
    include: [
      {
        model: Member,
        as: 'member',
        attributes: ['member_id', 'member_code', 'full_name', 'phone', 'email', 'status'],
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
    order: [['subscription_id', 'DESC']],
  });

  return subscriptions;
}

async function getSubscriptionByIdService(subscriptionId) {
  const subscription = await Subscription.findByPk(subscriptionId, {
    include: [
      {
        model: Member,
        as: 'member',
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
  });

  if (!subscription) {
    const err = new Error('Subscription not found.');
    err.statusCode = 404;
    throw err;
  }

  return subscription;
}

async function updateSubscriptionStatusService(subscriptionId, input = {}) {
  const rawStatus = String(input.status || '').toLowerCase().trim();
  if (!ALLOWED_SUB_STATUSES.includes(rawStatus)) {
    const err = new Error(
      `Invalid subscription status. Allowed values: ${ALLOWED_SUB_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }
  const nextStatus = normalizeSubStatusInput(rawStatus);

  const tx = await sequelize.transaction();
  try {
    const subscription = await Subscription.findByPk(subscriptionId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!subscription) {
      const err = new Error('Subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    const updates = { status: nextStatus };

    if (input.end_date) {
      updates.end_date = new Date(input.end_date);
    } else if (parseInt(input.extend_days || 0, 10) > 0) {
      const currentEnd = subscription.end_date ? new Date(subscription.end_date) : new Date();
      updates.end_date = addDays(currentEnd, parseInt(input.extend_days, 10));
    }

    await subscription.update(updates, { transaction: tx });
    await tx.commit();
    return subscription;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function changeSubscriptionPlanService(subscriptionId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      new_plan_id,
      promo_code,
      base_amount,
      paid_amount,
      start_date,
      payment_method = 'cash',
      mobile_provider = input.mobileProvider,
      reference_id,
      payment_proof_url,
    } = input;

    if (!new_plan_id) {
      const err = new Error('new_plan_id is required.');
      err.statusCode = 400;
      throw err;
    }

    const currentSub = await Subscription.findByPk(subscriptionId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!currentSub) {
      const err = new Error('Subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    const newPlan = MembershipPlan
      ? await MembershipPlan.findByPk(new_plan_id, {
          transaction: tx,
          lock: tx.LOCK.UPDATE,
        })
      : null;

    if (!newPlan) {
      const err = new Error('Target membership plan not found.');
      err.statusCode = 404;
      throw err;
    }

    const now = new Date();
    const startedAt = start_date ? new Date(start_date) : now;
    const effectiveDate = getMyanmarDateIso(startedAt);

    const cleanCode = normalizeEmptyToNull(promo_code);
    let promotion = null;
    if (cleanCode && Promotion) {
      promotion = await Promotion.findOne({
        where: { code: cleanCode.toUpperCase() },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!promotion) {
        const err = new Error('Selected promotion was not found.');
        err.statusCode = 400;
        throw err;
      }
      if (promotion.status !== 'active') {
        const err = new Error('Selected promotion is not active.');
        err.statusCode = 400;
        throw err;
      }
      const startDate = promotion.start_date
        ? String(promotion.start_date).slice(0, 10)
        : null;
      const endDate = promotion.end_date
        ? String(promotion.end_date).slice(0, 10)
        : null;
      if ((startDate && effectiveDate < startDate) || (endDate && effectiveDate > endDate)) {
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
    }

    const durationMonths = Math.max(
      1,
      parseInt(newPlan.duration_months ?? newPlan.months ?? 1, 10)
    );
    const durationDays = Math.max(
      1,
      parseInt(newPlan.duration_days ?? newPlan.days ?? durationMonths * 30, 10)
    );
    const rawBase =
      base_amount !== undefined && base_amount !== null
        ? Math.max(0, roundMoney(base_amount))
        : Math.max(0, roundMoney(newPlan.price));

    let discountAmount = 0;
    let bonusDays = 0;
    let promotionId = null;

    if (promotion) {
      promotionId = promotion.promotion_id ?? promotion.id ?? null;
      if (promotion.benefit_type === 'discount_percent' && promotion.discount_percent != null) {
        discountAmount = (rawBase * toNumber(promotion.discount_percent, 0)) / 100;
      } else if (promotion.discount_amount != null) {
        discountAmount = toNumber(promotion.discount_amount, 0);
      } else if (promotion.discount_percent != null) {
        discountAmount = (rawBase * toNumber(promotion.discount_percent, 0)) / 100;
      }
      discountAmount = Math.min(rawBase, Math.max(0, roundMoney(discountAmount)));
      bonusDays = Math.max(0, parseInt(promotion.bonus_days || 0, 10));
    }

    const netTotal = Math.max(0, roundMoney(rawBase - discountAmount));
    const totalDays = Math.max(1, durationDays + bonusDays);
    const expiresAt = addDays(startedAt, totalDays - 1);

    const requestedPaid =
      paid_amount !== undefined && paid_amount !== null
        ? Math.max(0, roundMoney(paid_amount))
        : netTotal;

    if (requestedPaid > netTotal && netTotal > 0) {
      const err = new Error('paid_amount cannot exceed net total amount.');
      err.statusCode = 400;
      throw err;
    }

    const effectivePaid = netTotal > 0 ? Math.min(netTotal, requestedPaid) : requestedPaid;
    const remainingAmount = Math.max(0, roundMoney(netTotal - effectivePaid));
    const paymentStatus =
      remainingAmount > 0 && effectivePaid > 0
        ? 'partial'
        : remainingAmount > 0 && effectivePaid === 0
          ? 'pending'
          : 'paid';

    const currentSubPk = currentSub.subscription_id ?? currentSub.id;
    const linkedCodeNumber = await nextSharedSequenceNumber(
      { Member, Subscription, Payment },
      tx
    );
    const receiptNo = generateCode('REG', linkedCodeNumber);

    const newSub = await Subscription.create(
      {
        subscription_code: generateCode('SUB', linkedCodeNumber),
        member_id: currentSub.member_id,
        plan_id: newPlan.plan_id ?? newPlan.id,
        promotion_id: promotionId,
        switched_from_subscription_id: currentSubPk,
        plan_name_snapshot: newPlan.name || 'Switched Plan',
        duration_months_snapshot: durationMonths,
        promo_code_snapshot: promotion?.code || cleanCode,
        base_price_snapshot: rawBase,
        registration_fee_snapshot: 0,
        discount_amount_snapshot: discountAmount,
        final_amount_snapshot: netTotal,
        bonus_days: bonusDays,
        start_date: startedAt,
        end_date: expiresAt,
        last_paid_date: getMyanmarDateIso(now),
        last_receipt_no: receiptNo,
        status: 'active',
        created_at: now,
        updated_at: now,
      },
      { transaction: tx }
    );

    const newSubPk = newSub.subscription_id ?? newSub.id;

    await currentSub.update(
      {
        status: 'switched',
        switched_to_subscription_id: newSubPk,
        updated_at: now,
      },
      { transaction: tx }
    );

    const payment = await createPaymentRecord(
      {
        receipt_no: receiptNo,
        receiptPrefix: 'REG',
        payment_type: 'membership',
        member_id: currentSub.member_id,
        subscription_id: newSubPk,
        item_name_snapshot: `${newSub.plan_name_snapshot} (Plan Change)`,
        promo_code_snapshot: promotion?.code || cleanCode,
        base_amount_snapshot: rawBase,
        discount_amount_snapshot: discountAmount,
        paid_amount_snapshot: effectivePaid,
        amount: effectivePaid,
        remaining_amount: remainingAmount,
        payment_method,
        mobile_provider,
        reference_id,
        payment_proof_url,
        status: paymentStatus,
      },
      tx
    );

    if (promotion && promotionId && paymentStatus !== 'failed') {
      await promotion.increment('used_count', { by: 1, transaction: tx });
    }

    await tx.commit();
    return {
      previous_subscription: currentSub,
      subscription: newSub,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function syncStripeBillingService(input = {}) {
  const tx = await sequelize.transaction();
  try {
    const {
      subscription_id,
      member_id,
      stripe_subscription_id,
      stripe_customer_id,
      stripe_invoice_id,
      stripe_payment_intent_id,
      amount_paid,
      subscription_status = 'active',
      extend_days,
      end_date,
    } = input;

    let subscription = null;
    if (subscription_id) {
      subscription = await Subscription.findByPk(subscription_id, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    } else if (stripe_subscription_id) {
      subscription = await Subscription.findOne({
        where: { stripe_subscription_id },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    } else if (member_id) {
      subscription = await Subscription.findOne({
        where: { member_id },
        order: [['subscription_id', 'DESC']],
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
    }

    if (!subscription) {
      const err = new Error('Matching subscription not found for Stripe sync.');
      err.statusCode = 404;
      throw err;
    }

    const rawStatus = String(subscription_status || '').toLowerCase().trim();
    const subUpdates = {
      status: ALLOWED_SUB_STATUSES.includes(rawStatus)
        ? normalizeSubStatusInput(rawStatus)
        : subscription.status,
    };

    if (stripe_subscription_id) subUpdates.stripe_subscription_id = stripe_subscription_id;
    if (stripe_customer_id) subUpdates.stripe_customer_id = stripe_customer_id;
    if (end_date) {
      subUpdates.end_date = new Date(end_date);
    } else if (parseInt(extend_days || 0, 10) > 0) {
      const base = subscription.end_date ? new Date(subscription.end_date) : new Date();
      subUpdates.end_date = addDays(base, parseInt(extend_days, 10));
    }

    await subscription.update(subUpdates, { transaction: tx });

    let payment = null;
    const paidVal = roundMoney(amount_paid);
    if (paidVal > 0 || stripe_invoice_id || stripe_payment_intent_id) {
      payment = await createPaymentRecord(
        {
          receiptPrefix: 'STP',
          payment_type: 'membership',
          member_id: subscription.member_id,
          subscription_id: subscription.subscription_id ?? subscription.id,
          item_name_snapshot: `${subscription.plan_name_snapshot || 'Membership'} (Stripe Sync)`,
          base_amount_snapshot: paidVal,
          discount_amount_snapshot: 0,
          paid_amount_snapshot: paidVal,
          amount: paidVal,
          remaining_amount: 0,
          payment_method: 'card',
          reference_id: stripe_invoice_id || stripe_payment_intent_id || null,
          stripe_invoice_id: normalizeEmptyToNull(stripe_invoice_id),
          stripe_payment_intent_id: normalizeEmptyToNull(stripe_payment_intent_id),
          status: 'paid',
        },
        tx
      );
    }

    await tx.commit();
    return {
      subscription,
      payment,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  listSubscriptionsService,
  getSubscriptionByIdService,
  updateSubscriptionStatusService,
  changeSubscriptionPlanService,
  syncStripeBillingService,
  expireElapsedSubscriptions,
};
```

## src/services/memberLifecycle.service.js

```javascript
'use strict';
const { Op } = require('sequelize');
const db = require('../models');
const { createPaymentRecord } = require('./payment.service');
const membershipSettingsService = require('./membershipSettings.service');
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
  return addDays(baseDate, safeDays - 1);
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
  if (inputStartDate) {
    const customStart = new Date(inputStartDate);
    const safeStart = Number.isNaN(customStart.getTime()) ? now : customStart;
    return {
      isAlreadyExpired,
      startedAt: safeStart,
      expiresAt: addInclusiveDays(safeStart, totalDays),
    };
  }
  if (!isAlreadyExpired && hasValidCurrentStart && hasValidCurrentEnd) {
    const nextStart = addDays(currentEnd, 1);
    return {
      isAlreadyExpired: false,
      startedAt: currentStart,
      expiresAt: addInclusiveDays(nextStart, totalDays),
    };
  }
  const nextStart = hasValidCurrentEnd ? addDays(currentEnd, 1) : now;
  return {
    isAlreadyExpired: true,
    startedAt: nextStart,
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
// áƒ á€•á€¯á€¶ á á€•á€¯á€¶ á€á€½á€€á€ºá€á€²á€·á€”á€±á€›á€¬á€™á€¾á€¬ registration fee á€™á€•á€«á€¡á€±á€¬á€„á€º á€–á€šá€ºá€•á€±á€¸á€á€²á€· helper
function getSubPlanOnlyPaidAmount({ currentSub, latestSubPayment }) {
  const rawPaid = toNumber(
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
  const appliedCredit = Math.min(creditCalc.availableCredit, pricing.netTotal);
  const remainingCredit = Math.max(
    0,
    roundMoney(creditCalc.availableCredit - appliedCredit)
  );
  const rawPayableAfterCredit = Math.max(
    0,
    roundMoney(pricing.netTotal - appliedCredit)
  );
  const payableAfterCredit = roundUpTo100(rawPayableAfterCredit);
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
      available_credit: creditCalc.availableCredit,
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
    // Renewal á€™á€¾á€¬á€œá€Šá€ºá€¸ á€›á€¾á€­á€•á€¼á€®á€¸á€žá€¬á€¸ member.credit_balance á€€á€­á€¯ á€”á€¾á€¯á€á€ºá€•á€¼á€®á€¸ á€€á€»á€”á€ºá€á€¬á€€á€­á€¯ á€•á€¼á€”á€ºá€žá€­á€™á€ºá€¸á€™á€šá€º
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
          const resolvedDates = resolveRenewalDates({
            targetSub: existingSub,
            inputStartDate: null,
            durationDays,
            bonusDays: existingSub.bonus_days || 0,
            now,
          });
          await existingSub.update(
            {
              end_date: resolvedDates.expiresAt,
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
```

## src/controllers/member.controller.js

```javascript
'use strict';

const {
  listMembersService,
  getMemberByIdService,
  updateMemberProfileService,
  updateMemberStatusService,
} = require('../services/member.service');

exports.listMembers = async (req, res) => {
  try {
    const result = await listMembersService(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to fetch members.',
      error: err.message,
    });
  }
};

exports.getMemberById = async (req, res) => {
  try {
    const member = await getMemberByIdService(req.params.memberId);
    return res.status(200).json({ member });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to fetch member details.',
      error: err.message,
    });
  }
};

exports.updateMemberProfile = async (req, res) => {
  try {
    const member = await updateMemberProfileService(req.params.memberId, req.body);
    return res.status(200).json({
      message: 'Member profile updated successfully.',
      member,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update member profile.',
      error: err.message,
    });
  }
};

exports.updateMemberStatus = async (req, res) => {
  try {
    const member = await updateMemberStatusService(req.params.memberId, req.body.status);
    return res.status(200).json({
      message: 'Member status updated successfully.',
      member,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update member status.',
      error: err.message,
    });
  }
};
```

## src/controllers/membershipPlan.controller.js

```javascript
'use strict';

const membershipPlanService = require('../services/membershipPlan.service');

function resolvePlanId(req) {
  return req.validated?.params?.planId;
}

function resolveActorId(req) {
  return req.user?.id ?? req.user?.user_id ?? null;
}

const membershipPlanController = {
  async list(req, res, next) {
    try {
      const data = await membershipPlanService.getAll(req.validated?.query ?? {});
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async detail(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.getById(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async create(req, res, next) {
    try {
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await membershipPlanService.create(payload);
      return res.status(201).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async update(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await membershipPlanService.update(planId, payload);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async announce(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.announce(planId, {
        actorId: resolveActorId(req),
      });
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.remove(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = membershipPlanController;
```

## src/controllers/dailyPassPlan.controller.js

```javascript
'use strict';

const dailyPassPlanService = require('../services/dailyPassPlan.service');

function resolvePlanId(req) {
  return req.validated?.params?.dailyPassId;
}

function resolveActorId(req) {
  return req.user?.id ?? req.user?.user_id ?? null;
}

function handleError(err, next) {
  return next(err);
}

const dailyPassPlanController = {
  async list(req, res, next) {
    try {
      const data = await dailyPassPlanService.getAll(req.validated?.query ?? {});
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async detail(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await dailyPassPlanService.getById(planId);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async create(req, res, next) {
    try {
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await dailyPassPlanService.create(payload);
      return res.status(201).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async update(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await dailyPassPlanService.update(planId, payload);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async announce(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await dailyPassPlanService.announce(planId, {
        actorId: resolveActorId(req),
      });
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },
};

module.exports = dailyPassPlanController;
```

## src/controllers/dailyPass.controller.js

```javascript
'use strict';

const {
  listDailyPassesService,
  getDailyPassByIdService,
  updateDailyPassStatusService,
  checkInDailyPassService,
} = require('../services/dailyPass.service');

exports.listDailyPasses = async (req, res) => {
  try {
    const passes = await listDailyPassesService(req.query);
    return res.status(200).json({
      data: passes,
      total: passes.length,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load daily passes.',
      error: err.message,
    });
  }
};

exports.getDailyPassById = async (req, res) => {
  try {
    const pass = await getDailyPassByIdService(req.params.dailyPassId);
    return res.status(200).json({ dailyPass: pass });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load daily pass details.',
      error: err.message,
    });
  }
};

exports.updateDailyPassStatus = async (req, res) => {
  try {
    const pass = await updateDailyPassStatusService(req.params.dailyPassId, req.body);
    return res.status(200).json({
      message: 'Daily pass status updated.',
      dailyPass: pass,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update daily pass status.',
      error: err.message,
    });
  }
};

exports.checkInDailyPass = async (req, res) => {
  try {
    const pass = await checkInDailyPassService(req.params.dailyPassId);
    return res.status(200).json({
      message: 'Daily pass checked in successfully.',
      dailyPass: pass,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to check in daily pass.',
      error: err.message,
    });
  }
};
```

## src/controllers/payment.controller.js

```javascript
'use strict';

const {
  listPaymentsService,
  createPaymentRecord,
  checkoutDailyPassService,
  markReceiptPrintedService,
} = require('../services/payment.service');
const {
  registerMemberService,
  switchMemberPlanService,
  settleMemberBalanceService,
} = require('../services/memberLifecycle.service');

async function resolvePaymentId(identifier) {
  const cleanIdentifier = String(identifier ?? '').trim();
  if (!cleanIdentifier) return null;
  if (/^\d+$/.test(cleanIdentifier)) return cleanIdentifier;

  const db = require('../models');
  const payment = await db.Payment.findOne({
    where: { receipt_no: cleanIdentifier },
  });
  if (payment) return payment.payment_id ?? payment.id;

  const paymentIdMatch = cleanIdentifier.match(/^PAY-(\d+)$/i);
  return paymentIdMatch ? paymentIdMatch[1] : cleanIdentifier;
}

exports.listPayments = async (req, res) => {
  try {
    const payments = await listPaymentsService(req.query);
    return res.status(200).json({
      data: payments,
      payments,
      total: payments.length,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load payments.',
      error: err.message,
    });
  }
};

exports.createPayment = async (req, res) => {
  try {
    const input = req.body || {};
    const paymentType = String(input.payment_type || 'membership').toLowerCase();

    if (
      paymentType === 'registration' ||
      (input.full_name && input.phone && input.plan_id)
    ) {
      const result = await registerMemberService(input);
      return res.status(201).json({
        message: 'Registration and payment saved successfully.',
        ...result,
      });
    }

    if (
      input.member_id &&
      (input.new_plan_id ||
        input.plan_change === true ||
        input.plan_switch === true ||
        input.switch_from_subscription_id ||
        input.action === 'plan_change' ||
        input.action === 'plan_switch')
    ) {
      const result = await switchMemberPlanService(input.member_id, input);
      return res.status(201).json({
        message: 'Plan change payment saved successfully.',
        ...result,
      });
    }

    if (paymentType === 'daily') {
      const result = await checkoutDailyPassService(input);
      return res.status(201).json({
        message: 'Daily pass checkout completed.',
        ...result,
      });
    }

    if (!['membership', 'class'].includes(paymentType)) {
      return res.status(400).json({
        message: 'payment_type must be membership, registration, daily, or class.',
      });
    }
    if (input.amount === undefined && input.paid_amount_snapshot === undefined) {
      return res.status(400).json({
        message: 'amount or paid_amount_snapshot is required.',
      });
    }
    const amount = Number(input.paid_amount_snapshot ?? input.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({
        message: 'amount must be a non-negative number.',
      });
    }
    if (!input.payment_method) {
      return res.status(400).json({
        message: 'payment_method is required.',
      });
    }

    const payment = await createPaymentRecord(input);
    return res.status(201).json({
      message: 'Payment saved successfully.',
      payment,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to save payment.',
      error: err.message,
    });
  }
};

exports.checkoutDailyPass = async (req, res) => {
  try {
    const result = await checkoutDailyPassService(req.body);
    return res.status(201).json({
      message: 'Daily pass checkout completed.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to checkout daily pass.',
      error: err.message,
    });
  }
};

exports.settlePaymentByBody = async (req, res) => {
  try {
    const body = req.body || {};
    const { payment_id, receipt_no, member_id } = body;
    const paymentIdentifiers = [
      ...new Set(
        [receipt_no, payment_id]
          .map((identifier) => String(identifier ?? '').trim())
          .filter(Boolean)
      ),
    ];

    const db = require('../models');

    if (paymentIdentifiers.length > 0) {
      let resolvedPayment = null;
      for (const identifier of paymentIdentifiers) {
        const resolvedId = await resolvePaymentId(identifier);
        if (!resolvedId) continue;
        resolvedPayment = /^\d+$/.test(String(resolvedId))
          ? await db.Payment.findByPk(Number(resolvedId))
          : await db.Payment.findOne({ where: { receipt_no: identifier } });
        if (resolvedPayment) break;
      }

      if (!resolvedPayment) {
        return res.status(404).json({
          message: 'Payment record not found.',
          error: 'Payment record not found.',
        });
      }

      const rawMemberId = member_id || resolvedPayment.member_id || null;
      const targetMemberId =
        rawMemberId !== null && /^\d+$/.test(String(rawMemberId).trim())
          ? Number(rawMemberId)
          : null;

      // Allow pending registration payments (member_id === null) to reach
      // settleMemberBalanceService so pending_registration_data can be finalized.
      const result = await settleMemberBalanceService(targetMemberId, {
        ...body,
        payment_id: resolvedPayment.payment_id ?? resolvedPayment.id,
      });

      return res.status(200).json({
        message: 'Payment balance settled.',
        payment: result.settlement_payment,
        ...result,
      });
    }

    if (member_id && /^\d+$/.test(String(member_id).trim())) {
      const result = await settleMemberBalanceService(
        Number(member_id),
        body
      );
      return res.status(200).json({
        message: 'Member balance settled.',
        payment: result.settlement_payment,
        ...result,
      });
    }

    return res.status(400).json({
      message: 'Valid payment_id or receipt_no is required to settle balance.',
    });
  } catch (err) {
    console.error('[settlePaymentByBody] error:', err);
    return res.status(err.statusCode || 500).json({
      message: err.original?.sqlMessage || err.message || 'Failed to settle payment.',
      remaining_amount: err.remaining_amount,
      error: err.original?.sqlMessage || err.message,
    });
  }
};

exports.settlePartialPayment = async (req, res) => {
  try {
    const db = require('../models');
    const resolvedId = await resolvePaymentId(req.params.paymentId);
    const payment = resolvedId
      ? /^\d+$/.test(String(resolvedId))
        ? await db.Payment.findByPk(Number(resolvedId))
        : await db.Payment.findOne({ where: { receipt_no: req.params.paymentId } })
      : null;

    if (!payment) {
      return res.status(404).json({
        message: 'Payment record not found.',
        error: 'Payment record not found.',
      });
    }

    const targetMemberId = payment.member_id ? Number(payment.member_id) : null;

    const result = await settleMemberBalanceService(targetMemberId, {
      ...(req.body || {}),
      payment_id: payment.payment_id ?? payment.id,
    });

    return res.status(200).json({
      message: 'Partial payment settled.',
      payment: result.settlement_payment,
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to settle partial payment.',
      remaining_amount: err.remaining_amount,
      error: err.message,
    });
  }
};

exports.markReceiptPrinted = async (req, res) => {
  try {
    const identifier =
      req.params.identifier ||
      req.body?.identifier ||
      req.body?.payment_id ||
      req.body?.receipt_no;
    if (!identifier) {
      return res.status(400).json({
        message: 'payment_id or receipt_no is required to record receipt printing.',
      });
    }
    const payment = await markReceiptPrintedService(identifier);
    return res.status(200).json({
      message: 'Receipt print recorded.',
      receipt: payment,
      payment,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update receipt print status.',
      error: err.message,
    });
  }
};
function buildActorFromReq(req) {
  const user = req?.user;
  if (!user) return null;
  return {
    user_id: user.user_id ?? user.userId ?? user.id ?? null,
    name: user.name ?? user.full_name ?? user.email ?? null,
    email: user.email ?? null,
    role:
      typeof user.role === 'string'
        ? user.role
        : user.role?.name ?? user.role_name ?? null,
  };
}
```

## src/controllers/paymentVerification.controller.js

```javascript
'use strict';

const verification = require('../services/paymentVerification.service');

function actorFromRequest(req) {
  return {
    userId: req.user?.userId ?? null,
    email: req.user?.email ?? null,
    name: req.user?.name ?? req.user?.email ?? null,
    role: req.user?.role?.name ?? null,
  };
}

exports.summary = async (req, res, next) => {
  try { return res.status(200).json({ data: await verification.getSummary() }); }
  catch (error) { return next(error); }
};

exports.queue = async (req, res, next) => {
  try { return res.status(200).json(await verification.getQueue(req.query)); }
  catch (error) { return next(error); }
};

exports.verify = async (req, res, next) => {
  try { return res.status(200).json({ message: 'Payment verified.', payment: await verification.changeStatus(req.params.paymentId, 'verified', req.body?.note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.reject = async (req, res, next) => {
  const note = String(req.body?.verification_note ?? req.body?.note ?? '').trim();
  if (!note) return res.status(400).json({ message: 'verification_note is required.' });
  try { return res.status(200).json({ message: 'Payment rejected for review.', payment: await verification.changeStatus(req.params.paymentId, 'rejected', note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.flag = async (req, res, next) => {
  const note = String(req.body?.verification_note ?? req.body?.note ?? '').trim();
  if (!note) return res.status(400).json({ message: 'verification_note is required.' });
  try { return res.status(200).json({ message: 'Payment flagged for review.', payment: await verification.changeStatus(req.params.paymentId, 'flagged', note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.bulkVerify = async (req, res, next) => {
  try { return res.status(200).json(await verification.bulkVerify(req.body?.payment_ids, actorFromRequest(req))); }
  catch (error) { return next(error); }
};
```

## src/controllers/subscription.controller.js

```javascript
'use strict';

const {
  listSubscriptionsService,
  getSubscriptionByIdService,
  updateSubscriptionStatusService,
  changeSubscriptionPlanService,
  syncStripeBillingService,
} = require('../services/subscription.service');

exports.listSubscriptions = async (req, res) => {
  try {
    const subscriptions = await listSubscriptionsService(req.query);
    return res.status(200).json({
      data: subscriptions,
      total: subscriptions.length,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load subscriptions.',
      error: err.message,
    });
  }
};

exports.getSubscriptionById = async (req, res) => {
  try {
    const subscription = await getSubscriptionByIdService(req.params.subscriptionId);
    return res.status(200).json({ subscription });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load subscription details.',
      error: err.message,
    });
  }
};

exports.updateSubscriptionStatus = async (req, res) => {
  try {
    const subscription = await updateSubscriptionStatusService(
      req.params.subscriptionId,
      req.body
    );
    return res.status(200).json({
      message: 'Subscription status updated.',
      subscription,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update subscription status.',
      error: err.message,
    });
  }
};

exports.changeSubscriptionPlan = async (req, res) => {
  try {
    const result = await changeSubscriptionPlanService(req.params.subscriptionId, req.body);
    return res.status(200).json({
      message: 'Subscription plan changed.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to change subscription plan.',
      error: err.message,
    });
  }
};

exports.syncStripeBilling = async (req, res) => {
  try {
    const result = await syncStripeBillingService(req.body);
    return res.status(200).json({
      message: 'Stripe billing synced.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to sync Stripe billing.',
      error: err.message,
    });
  }
};
```

## src/controllers/memberLifecycle.controller.js

```javascript
'use strict';

const {
  registerMemberService,
  renewMemberSubscriptionService,
  switchMemberPlanService,
  previewSwitchMemberPlanService,
  settleMemberBalanceService,
} = require('../services/memberLifecycle.service');

exports.registerMember = async (req, res) => {
  try {
    const result = await registerMemberService(req.body);
    return res.status(201).json({
      message: 'Member registered successfully.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to register member.',
      error: err.message,
    });
  }
};

exports.renewMemberSubscription = async (req, res) => {
  try {
    const result = await renewMemberSubscriptionService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member subscription renewed successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to renew member subscription.',
      error: err.message,
    });
  }
};

exports.previewSwitchMemberPlan = async (req, res) => {
  try {
    const input = {
      ...req.query,
      ...req.body,
    };
    const result = await previewSwitchMemberPlanService(
      req.params.memberId,
      input
    );
    return res.status(200).json({
      message: 'Plan switch credit preview calculated.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to preview plan switch.',
      error: err.message,
    });
  }
};

exports.switchMemberPlan = async (req, res) => {
  try {
    const result = await switchMemberPlanService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member plan switched successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to switch member plan.',
      error: err.message,
    });
  }
};

exports.settleMemberBalance = async (req, res) => {
  try {
    const result = await settleMemberBalanceService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member partial balance settled successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to settle member balance.',
      remaining_amount: err.remaining_amount,
      error: err.message,
    });
  }
};
function buildActorFromReq(req) {
  const user = req?.user;
  if (!user) return null;
  return {
    user_id: user.user_id ?? user.userId ?? user.id ?? null,
    name: user.name ?? user.full_name ?? user.email ?? null,
    email: user.email ?? null,
    role:
      typeof user.role === 'string'
        ? user.role
        : user.role?.name ?? user.role_name ?? null,
  };
}
```

## src/routes/member.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const memberController = require('../controllers/member.controller');

// List & search members (?status=&q=&page=&limit=)
router.get('/', memberController.listMembers);

// Get member details with subscriptions & payments
router.get('/:memberId', memberController.getMemberById);

// Update member profile fields
router.put('/:memberId', memberController.updateMemberProfile);
router.patch('/:memberId', memberController.updateMemberProfile);

// Update member status (active / inactive / blocked)
router.patch('/:memberId/status', memberController.updateMemberStatus);

module.exports = router;
```

## src/routes/membershipPlan.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const membershipPlanController = require('../controllers/membershipPlan.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const validator = require('../validators/membership-plan.validator');

// Auth / Role middleware á€›á€¾á€­á€›á€„á€º á€’á€®á€œá€­á€¯ á€‘á€Šá€·á€ºá€žá€¯á€¶á€¸á€”á€­á€¯á€„á€ºá€•á€«á€á€šá€º:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/', authorize(...P.MEMBERSHIP_PLAN_READ), validator.validateListMembershipPlans, membershipPlanController.list);
router.get('/:planId', authorize(...P.MEMBERSHIP_PLAN_READ), validator.validateMembershipPlanId, membershipPlanController.detail);

router.post('/', authorize(...P.MEMBERSHIP_PLAN_CREATE), validator.validateCreateMembershipPlan, membershipPlanController.create);
router.patch('/:planId', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateUpdateMembershipPlan, membershipPlanController.update);
router.put('/:planId', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateUpdateMembershipPlan, membershipPlanController.update);
router.patch('/:planId/announce', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateMembershipPlanAnnouncement, membershipPlanController.announce);

module.exports = router;
```

## src/routes/dailyPassPlan.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const dailyPassPlanController = require('../controllers/dailyPassPlan.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const validator = require('../validators/daily-pass.validator');

// Auth / Role middleware á€›á€¾á€­á€›á€„á€º á€’á€®á€œá€­á€¯ á€‘á€Šá€·á€ºá€žá€¯á€¶á€¸á€”á€­á€¯á€„á€ºá€•á€«á€á€šá€º:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/', authorize(...P.DAILY_PASS_READ), validator.validateListDailyPasses, dailyPassPlanController.list);
router.get('/:dailyPassId', authorize(...P.DAILY_PASS_READ), validator.validateDailyPassId, dailyPassPlanController.detail);

router.post('/', authorize(...P.DAILY_PASS_CREATE), validator.validateCreateDailyPass, dailyPassPlanController.create);
router.put('/:dailyPassId', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateUpdateDailyPass, dailyPassPlanController.update);
router.patch('/:dailyPassId', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateUpdateDailyPass, dailyPassPlanController.update);
router.patch('/:dailyPassId/announce', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateDailyPassAnnouncement, dailyPassPlanController.announce);

module.exports = router;
```

## src/routes/dailyPass.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const dailyPassController = require('../controllers/dailyPass.controller');

// List daily passes (?status=&visit_date=&q=)
router.get('/', dailyPassController.listDailyPasses);

// Get daily pass details + linked payments
router.get('/:dailyPassId', dailyPassController.getDailyPassById);

// Update daily pass status
router.patch('/:dailyPassId/status', dailyPassController.updateDailyPassStatus);

// Mark daily pass checked-in / used
router.post('/:dailyPassId/check-in', dailyPassController.checkInDailyPass);

module.exports = router;
```

## src/routes/payment.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');

// List payments (?payment_type=&status=&q=)
router.get('/', paymentController.listPayments);

// Record a payment or complete a registration/payment workflow.
router.post('/', paymentController.createPayment);

// Daily pass checkout
router.post('/daily-pass/checkout', paymentController.checkoutDailyPass);

// Record a printed receipt by identifier in the URL or body.
router.post('/print-receipt', paymentController.markReceiptPrinted);
router.patch('/:identifier/print-receipt', paymentController.markReceiptPrinted);

// Settle balance via body ({ payment_id, settle_amount, ... })
router.post('/settle', paymentController.settlePaymentByBody);

// Settle by payment_id, PAY-{payment_id}, or receipt_no
router.post('/:paymentId/settle', paymentController.settlePartialPayment);

// Mark receipt printed (payment_id or receipt_no)
router.post('/:identifier/print-receipt', paymentController.markReceiptPrinted);

module.exports = router;
```

## src/routes/accountantVerification.routes.js

```javascript
'use strict';

const express = require('express');
const controller = require('../controllers/paymentVerification.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const ROLES = require('../constants/rbac/roles');

const router = express.Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.ACCOUNTANT));
router.get('/summary', controller.summary);
router.get('/queue', controller.queue);
router.post('/payments/bulk-verify', controller.bulkVerify);
router.post('/payments/:paymentId/verify', controller.verify);
router.post('/payments/:paymentId/reject', controller.reject);
router.post('/payments/:paymentId/flag', controller.flag);

module.exports = router;
```

## src/routes/subscription.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscription.controller');
const { renewMemberSubscription } = require('../controllers/memberLifecycle.controller');

// List subscriptions (?status=&member_id=&q=)
router.get('/', subscriptionController.listSubscriptions);

// Sync Stripe invoice / payment intent / subscription status
router.post('/stripe-sync', subscriptionController.syncStripeBilling);

// Renew subscription period by subscriptionId
router.post('/:subscriptionId/renew', async (req, res) => {
  try {
    const { Subscription } = require('../models');
    const sub = await Subscription.findByPk(req.params.subscriptionId);
    if (!sub) {
      return res.status(404).json({ message: 'Subscription not found.' });
    }
    req.params.memberId = sub.member_id;
    req.body = {
      ...req.body,
      subscription_id: sub.subscription_id ?? sub.id,
    };
    return renewMemberSubscription(req, res);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to renew subscription.',
      error: err.message,
    });
  }
});

// Get subscription details + payments
router.get('/:subscriptionId', subscriptionController.getSubscriptionById);

// Update subscription status / expiry
router.patch('/:subscriptionId/status', subscriptionController.updateSubscriptionStatus);

// Change subscription plan & create switch payment record
router.post('/:subscriptionId/change-plan', subscriptionController.changeSubscriptionPlan);

module.exports = router;
```

## src/routes/memberLifecycle.routes.js

```javascript
'use strict';

const express = require('express');
const router = express.Router();
const memberLifecycleController = require('../controllers/memberLifecycle.controller');

// Direct member registration + initial subscription + initial payment
router.post('/register', memberLifecycleController.registerMember);

// Renew existing member subscription
router.post('/:memberId/renew', memberLifecycleController.renewMemberSubscription);

// Preview plan switch credit & payable amount (read-only)
router.get(
  '/:memberId/switch-preview',
  memberLifecycleController.previewSwitchMemberPlan
);

// Switch member subscription plan
router.post('/:memberId/switch-plan', memberLifecycleController.switchMemberPlan);

// Settle partial balance for a member
router.post(
  '/:memberId/settle-balance',
  memberLifecycleController.settleMemberBalance
);

module.exports = router;
```
