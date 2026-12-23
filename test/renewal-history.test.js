'use strict';
// These unit tests isolate existing payment workflows; notification behavior is tested separately.
require('../src/services/notification.service').createEvent = async () => null;

const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_NAME: 'unused',
  TEST_DB_NAME: 'unused_test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '1',
  DB_USER: 'unused',
  DB_PASSWORD: '',
});

const models = require('../src/models');
const {
  renewMemberSubscriptionService,
  settleMemberBalanceService,
} = require('../src/services/memberLifecycle.service');
const { toMyanmarDateOnly } = require('../src/utils/dateTime');

const MODEL_METHODS = [
  ['sequelize', 'transaction'],
  ['Member', 'findByPk'],
  ['Member', 'max'],
  ['Member', 'create'],
  ['Subscription', 'findOne'],
  ['Subscription', 'findByPk'],
  ['Subscription', 'max'],
  ['Subscription', 'create'],
  ['Payment', 'findByPk'],
  ['Payment', 'findOne'],
  ['Payment', 'max'],
  ['Payment', 'create'],
  ['MembershipPlan', 'findByPk'],
  ['MembershipPlan', 'findOne'],
  ['Promotion', 'findOne'],
  ['Promotion', 'increment'],
];

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function dateOnly(date) {
  return toMyanmarDateOnly(date);
}

function isolateModels(t) {
  const saved = MODEL_METHODS.map(([modelName, method]) => [
    models[modelName],
    method,
    models[modelName][method],
  ]);
  t.after(() => {
    for (const [model, method, fn] of saved) {
      model[method] = fn;
    }
  });
}

function createTransaction() {
  const pending = [];
  return {
    LOCK: { UPDATE: 'UPDATE' },
    committed: false,
    rolledBack: false,
    stage(fn) {
      pending.push(fn);
    },
    async commit() {
      this.committed = true;
      while (pending.length > 0) {
        pending.shift()();
      }
    },
    async rollback() {
      this.rolledBack = true;
      pending.length = 0;
    },
  };
}

function makeSubscription(initialValues, transaction) {
  const subscription = {
    subscription_id: 4,
    member_id: 4,
    plan_id: 7,
    plan_name_snapshot: 'Monthly',
    duration_months_snapshot: 1,
    bonus_days: 0,
    renewal_history: [],
    status: 'active',
    billing_provider: 'manual',
    final_amount_snapshot: 50000,
    last_receipt_no: null,
    last_paid_date: null,
    ...initialValues,
    _updates: [],
    async update(nextValues, options = {}) {
      subscription._updates.push({ values: nextValues, options });
      const apply = () => Object.assign(subscription, nextValues);
      if (options.transaction === transaction) {
        transaction.stage(apply);
      } else {
        apply();
      }
    },
    get({ plain } = {}) {
      if (!plain) return subscription;
      const { update, get, toJSON, _updates, ...plainRow } = subscription;
      return { ...plainRow };
    },
    toJSON() {
      const { update, get, toJSON, _updates, ...plainRow } = subscription;
      return { ...plainRow };
    },
  };
  return subscription;
}

function setupServiceMocks(t, options = {}) {
  isolateModels(t);
  const now = options.now || new Date();
  const oldStart = options.oldStart || addDays(now, -20);
  const oldEnd = options.oldEnd || addDays(now, 10);
  const tx = createTransaction();
  const targetSub =
    options.targetSub ||
    makeSubscription(
      {
        start_date: oldStart,
        end_date: oldEnd,
        ...(options.subscriptionValues || {}),
      },
      tx
    );
  const member = {
    member_id: 4,
    status: 'active',
    credit_balance: 0,
    async update(values) {
      Object.assign(member, values);
    },
  };
  const payments = [];
  let maxPaymentId = 10;
  let paymentSeq = 10;
  let promoIncrementCount = 0;

  models.sequelize.transaction = async () => tx;
  models.Member.findByPk = async () => member;
  models.Member.max = async () => 4;
  models.Member.create = async () => {
    throw new Error('Unexpected member creation in renewal test.');
  };
  models.Subscription.findOne = async () => targetSub;
  models.Subscription.findByPk = async (id) =>
    String(id) === String(targetSub.subscription_id) ? targetSub : null;
  models.Subscription.max = async () => 4;
  models.Subscription.create = async () => {
    throw new Error('Unexpected subscription creation in renewal test.');
  };
  models.Payment.findByPk = async (id) =>
    payments.find((row) => String(row.payment_id) === String(id)) || null;
  models.Payment.findOne = async () => null;
  models.Payment.max = async () => maxPaymentId;
  models.Payment.create = async (values) => {
    if (options.paymentCreate) {
      return options.paymentCreate(values, {
        payments,
        setMaxPaymentId: (value) => {
          maxPaymentId = value;
        },
      });
    }
    paymentSeq += 1;
    maxPaymentId = Math.max(maxPaymentId, paymentSeq);
    const row = {
      payment_id: paymentSeq,
      ...values,
      async update(nextValues) {
        Object.assign(row, nextValues);
      },
    };
    payments.push(row);
    return row;
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 7,
    name: 'Monthly',
    duration_months: 1,
    price: 50000,
    registration_fee: 0,
    status: 'active',
    ...(options.plan || {}),
  });
  models.MembershipPlan.findOne = async () => ({
    plan_id: 7,
    name: 'Monthly',
    duration_months: 1,
    price: 50000,
    registration_fee: 0,
    status: 'active',
    ...(options.plan || {}),
  });
  const promotion = options.promotion || null;
  if (promotion) {
    const originalIncrement = promotion.increment;
    promotion.increment = async (...args) => {
      promoIncrementCount += 1;
      if (typeof originalIncrement === 'function') {
        return originalIncrement.apply(promotion, args);
      }
      return undefined;
    };
  }
  models.Promotion.findOne = async () => promotion;
  models.Promotion.increment = async () => {
    promoIncrementCount += 1;
  };

  return {
    now,
    oldStart,
    oldEnd,
    tx,
    targetSub,
    member,
    payments,
    getPromoIncrementCount: () => promoIncrementCount,
  };
}

test('early full-payment renewal preserves continuous access and persists history', async (t) => {
  const now = new Date();
  const oldStart = addDays(now, -20);
  const oldEnd = addDays(now, 10);
  const futureStart = addDays(oldEnd, 1);
  const ctx = setupServiceMocks(t, {
    now,
    oldStart,
    oldEnd,
  });

  const result = await renewMemberSubscriptionService(4, {
    subscription_id: 4,
    plan_id: 7,
    start_date: dateOnly(futureStart),
    paid_amount: 50000,
    payment_method: 'cash',
  });

  const expectedNewStart = addDays(oldEnd, 1);
  const expectedNewEnd = addDays(expectedNewStart, 30);

  assert.equal(ctx.tx.committed, true);
  assert.equal(ctx.targetSub.start_date.getTime(), oldStart.getTime());
  assert.equal(ctx.targetSub.end_date.getTime(), expectedNewEnd.getTime());
  assert.equal(ctx.targetSub.renewal_history.length, 1);

  const entry = ctx.targetSub.renewal_history[0];
  assert.equal(entry.previous_start_date, dateOnly(oldStart));
  assert.equal(entry.previous_end_date, dateOnly(oldEnd));
  assert.equal(entry.new_start_date, dateOnly(expectedNewStart));
  assert.equal(entry.new_end_date, dateOnly(expectedNewEnd));
  assert.equal(entry.duration_months, 1);
  assert.equal(entry.amount, 50000);
  assert.equal(entry.payment_method, 'cash');
  assert.equal(entry.receipt_no, result.payment.receipt_no);
  assert.ok(!Number.isNaN(Date.parse(entry.renewed_at)));

  assert.equal(result.previous_subscription, ctx.targetSub);
  assert.deepEqual(result.subscription.renewal_history, ctx.targetSub.renewal_history);
});

test('repeated full renewals prepend new history and preserve older entries', async (t) => {
  const now = new Date();
  const oldStart = addDays(now, -20);
  const oldEnd = addDays(now, 10);
  const ctx = setupServiceMocks(t, {
    now,
    oldStart,
    oldEnd,
  });

  await renewMemberSubscriptionService(4, {
    subscription_id: 4,
    plan_id: 7,
    paid_amount: 50000,
    payment_method: 'cash',
  });
  const firstEntry = ctx.targetSub.renewal_history[0];
  const firstEnd = ctx.targetSub.end_date;

  await renewMemberSubscriptionService(4, {
    subscription_id: 4,
    plan_id: 7,
    paid_amount: 50000,
    payment_method: 'cash',
  });

  assert.equal(ctx.targetSub.renewal_history.length, 2);
  assert.equal(ctx.targetSub.renewal_history[0].previous_end_date, dateOnly(firstEnd));
  assert.equal(
    ctx.targetSub.renewal_history[0].new_start_date,
    dateOnly(addDays(firstEnd, 1))
  );
  assert.deepEqual(ctx.targetSub.renewal_history[1], firstEntry);
  assert.notEqual(
    ctx.targetSub.renewal_history[0].receipt_no,
    ctx.targetSub.renewal_history[1].receipt_no
  );
});

test('renewal preserves Baka promotion eligibility based on the supplied start date', async (t) => {
  const now = new Date();
  const oldStart = addDays(now, -20);
  const oldEnd = addDays(now, 10);
  const futureStart = addDays(oldEnd, 1);
  const promotion = {
    promotion_id: 12,
    code: 'NEXTONLY',
    status: 'active',
    benefit_type: 'discount_amount',
    discount_amount: 10000,
    bonus_days: 3,
    max_uses: 10,
    used_count: 0,
    start_date: dateOnly(futureStart),
    end_date: dateOnly(addDays(futureStart, 1)),
    async increment() {},
  };
  const ctx = setupServiceMocks(t, {
    now,
    oldStart,
    oldEnd,
    promotion,
  });

  const result = await renewMemberSubscriptionService(4, {
    subscription_id: 4,
    plan_id: 7,
    promo_code: 'NEXTONLY',
    start_date: dateOnly(futureStart),
    paid_amount: 40000,
    payment_method: 'cash',
  });

  const expectedNewStart = addDays(oldEnd, 1);
  const expectedNewEnd = addDays(expectedNewStart, 33);
  assert.equal(ctx.getPromoIncrementCount(), 1);
  assert.equal(result.subscription.end_date.getTime(), expectedNewEnd.getTime());
  assert.equal(result.subscription.bonus_days, 3);
  assert.equal(result.subscription.renewal_history.length, 1);
  assert.equal(
    result.subscription.renewal_history[0].new_end_date,
    dateOnly(expectedNewEnd)
  );
  assert.equal(result.payment.amount, 40000);
});

test('partial renewal records history exactly once on final settlement, not while unpaid', async (t) => {
  const now = new Date();
  const oldStart = addDays(now, -20);
  const oldEnd = addDays(now, 10);
  const ctx = setupServiceMocks(t, {
    now,
    oldStart,
    oldEnd,
  });

  const renewal = await renewMemberSubscriptionService(4, {
    subscription_id: 4,
    plan_id: 7,
    start_date: dateOnly(addDays(oldEnd, 1)),
    paid_amount: 20000,
    payment_method: 'cash',
  });

  assert.equal(renewal.payment.status, 'partial');
  assert.equal(ctx.targetSub.end_date.getTime(), oldEnd.getTime());
  assert.equal(ctx.targetSub.renewal_history.length, 0);
  assert.equal(
    ctx.targetSub._updates.some((call) => call.values.renewal_history),
    false
  );
  const renewalPendingMetadata =
    renewal.payment.pending_registration_data ??
    renewal.payment.pendingRegistrationData;
  assert.equal(renewalPendingMetadata == null, true);

  const settlement = await settleMemberBalanceService(4, {
    payment_id: renewal.payment.payment_id,
    settle_amount: 30000,
    payment_method: 'kpay',
  });

  const expectedNewStart = addDays(oldEnd, 1);
  const expectedNewEnd = addDays(expectedNewStart, 30);
  assert.equal(ctx.targetSub.start_date.getTime(), oldStart.getTime());
  assert.equal(ctx.targetSub.end_date.getTime(), expectedNewEnd.getTime());
  assert.equal(ctx.targetSub.renewal_history.length, 1);

  const entry = ctx.targetSub.renewal_history[0];
  assert.equal(entry.previous_start_date, dateOnly(oldStart));
  assert.equal(entry.previous_end_date, dateOnly(oldEnd));
  assert.equal(entry.new_start_date, dateOnly(expectedNewStart));
  assert.equal(entry.new_end_date, dateOnly(expectedNewEnd));
  assert.equal(entry.amount, 50000);
  assert.equal(entry.payment_method, 'kpay');
  assert.equal(entry.receipt_no, settlement.settlement_payment.receipt_no);

  await assert.rejects(
    settleMemberBalanceService(4, {
      payment_id: renewal.payment.payment_id,
      settle_amount: 1,
    }),
    (error) => error.statusCode === 400
  );
  assert.equal(ctx.targetSub.renewal_history.length, 1);
});

test('failed renewal transaction rolls back without persisting renewal history', async (t) => {
  const now = new Date();
  const oldStart = addDays(now, -20);
  const oldEnd = addDays(now, 10);
  const ctx = setupServiceMocks(t, {
    now,
    oldStart,
    oldEnd,
    paymentCreate: async () => {
      throw new Error('payment insert failed');
    },
  });

  await assert.rejects(
    renewMemberSubscriptionService(4, {
      subscription_id: 4,
      plan_id: 7,
      paid_amount: 50000,
      payment_method: 'cash',
    }),
    /payment insert failed/
  );

  assert.equal(ctx.tx.committed, false);
  assert.equal(ctx.tx.rolledBack, true);
  assert.equal(ctx.targetSub.end_date.getTime(), oldEnd.getTime());
  assert.equal(ctx.targetSub.renewal_history.length, 0);
  assert.equal(
    ctx.targetSub._updates.some(
      (call) =>
        Array.isArray(call.values.renewal_history) &&
        call.values.renewal_history.length === 1
    ),
    true
  );
});
