'use strict';
// These unit tests isolate existing payment workflows; notification behavior is tested separately.
require('../src/services/notification.service').createEvent = async () => null;

const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const paymentController = require('../src/controllers/payment.controller');
const paymentRoutes = require('../src/routes/payment.routes');

test('payment router registers POST /api/payments', () => {
  const hasCreateRoute = paymentRoutes.stack.some(
    (layer) => layer.route?.path === '/' && layer.route.methods.post
  );
  assert.equal(hasCreateRoute, true);
});

test('payment controller saves a payment record', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    memberFindByPk: models.Member.findByPk,
    memberMax: models.Member.max,
    subscriptionMax: models.Subscription.max,
    subscriptionFindByPk: models.Subscription.findByPk,
    membershipPlanFindOne: models.MembershipPlan.findOne,
  };
  const transaction = {
    async commit() {},
    async rollback() {},
  };
  models.sequelize.transaction = async () => transaction;
  models.Payment.max = async () => 0;
  models.Payment.create = async (values, options) => {
    assert.equal(options.transaction, transaction);
    return { ...values, payment_id: 1 };
  };

  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await paymentController.createPayment(
      {
        body: {
          payment_type: 'membership',
          member_id: 3,
          amount: 25,
          currency: 'MMK',
          payment_method: 'cash',
        },
      },
      response
    );

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.payment.payment_id, 1);
    assert.equal(response.body.payment.amount, 25);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
  }
});

test('settlement URL resolves a receipt number before loading its payment row', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    paymentFindOne: models.Payment.findOne,
    paymentFindByPk: models.Payment.findByPk,
  };
  let receiptLookup;
  let loadedPaymentId;
  const transaction = {
    LOCK: { UPDATE: 'UPDATE' },
    async rollback() {},
  };

  models.sequelize.transaction = async () => transaction;
  models.Payment.findOne = async ({ where }) => {
    receiptLookup = where;
    return { payment_id: 42 };
  };
  models.Payment.findByPk = async (paymentId) => {
    loadedPaymentId = paymentId;
    return null;
  };

  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await paymentController.settlePartialPayment(
      { params: { paymentId: 'PAY-196928' }, body: { settle_amount: 10 } },
      response
    );

    assert.deepEqual(receiptLookup, { receipt_no: 'PAY-196928' });
    assert.equal(loadedPaymentId, 42);
    assert.equal(response.statusCode, 404);
    assert.equal(response.body.message, 'Payment record not found.');
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.paymentFindOne;
    models.Payment.findByPk = originals.paymentFindByPk;
  }
});

test('settlement URL accepts the PAY-{payment_id} identifier format', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    paymentFindOne: models.Payment.findOne,
    paymentFindByPk: models.Payment.findByPk,
  };
  let loadedPaymentId;
  const transaction = {
    LOCK: { UPDATE: 'UPDATE' },
    async rollback() {},
  };

  models.sequelize.transaction = async () => transaction;
  models.Payment.findOne = async () => null;
  models.Payment.findByPk = async (paymentId) => {
    loadedPaymentId = paymentId;
    return null;
  };

  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await paymentController.settlePartialPayment(
      { params: { paymentId: 'PAY-196928' }, body: { settle_amount: 10 } },
      response
    );

    assert.equal(loadedPaymentId, '196928');
    assert.equal(response.statusCode, 404);
    assert.equal(response.body.message, 'Payment record not found.');
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.paymentFindOne;
    models.Payment.findByPk = originals.paymentFindByPk;
  }
});

test('body settlement falls back to receipt_no when payment_id is stale', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    paymentFindOne: models.Payment.findOne,
    paymentFindByPk: models.Payment.findByPk,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
  };
  let receiptLookup;
  let loadedPaymentId;
  const transaction = {
    LOCK: { UPDATE: 'UPDATE' },
    async commit() {},
    async rollback() {},
  };
  const originalPayment = {
    payment_id: 42,
    receipt_no: 'REG-2026-0001',
    payment_type: 'membership',
    member_id: 3,
    subscription_id: 7,
    item_name_snapshot: 'Monthly Plan',
    amount: '10.00',
    paid_amount_snapshot: '10.00',
    remaining_amount: '10.00',
    currency: 'MMK',
    async update(values) {
      Object.assign(this, values);
    },
  };

  models.sequelize.transaction = async () => transaction;
  models.Payment.findOne = async ({ where }) => {
    if (where.receipt_no) {
      receiptLookup = where;
      return originalPayment;
    }
    return null;
  };
  models.Payment.findByPk = async (paymentId) => {
    loadedPaymentId = paymentId;
    return originalPayment;
  };
  models.Payment.max = async () => 42;
  models.Payment.create = async (values) => ({ ...values, payment_id: 43 });
  models.Member.max = async () => 3;
  models.Subscription.max = async () => 7;
  models.Subscription.findByPk = async () => ({
    subscription_id: 7,
    async update() {},
  });
  models.MembershipPlan.findOne = async () => null;
  models.Member.findByPk = async () => ({
    member_id: 3,
    credit_balance: '0',
    async update() {},
  });

  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await paymentController.settlePaymentByBody(
      {
        body: {
          payment_id: 999,
          receipt_no: 'REG-2026-0001',
          settle_amount: 10,
        },
      },
      response
    );

    assert.deepEqual(receiptLookup, { receipt_no: 'REG-2026-0001' });
    assert.equal(loadedPaymentId, 42);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.payment.payment_id, 43);
    assert.equal(response.body.payment.amount, 10);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.paymentFindOne;
    models.Payment.findByPk = originals.paymentFindByPk;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.Member.findByPk = originals.memberFindByPk;
    models.Member.max = originals.memberMax;
    models.Subscription.max = originals.subscriptionMax;
    models.Subscription.findByPk = originals.subscriptionFindByPk;
    models.MembershipPlan.findOne = originals.membershipPlanFindOne;
  }
});
