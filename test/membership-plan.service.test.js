'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const service = require('../src/services/membershipPlan.service');

test('referenced membership plans reject material price changes', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    findByPk: models.MembershipPlan.findByPk,
    count: models.Subscription.count,
  };
  const record = {
    plan_id: '9007199254740993', name: 'Standard', duration_months: 1, price: '100.00',
    registration_fee: '5.00', currency: 'MMK', status: 'active', history: [],
    get: () => ({ plan_id: '9007199254740993', name: 'Standard', duration_months: 1, price: '100.00', registration_fee: '5.00', currency: 'MMK', status: 'active', history: [] }),
    async update() { throw new Error('update must not run'); },
  };
  models.sequelize.transaction = async () => ({ LOCK: { UPDATE: 'UPDATE' }, async commit() {}, async rollback() {} });
  models.MembershipPlan.findByPk = async () => record;
  models.Subscription.count = async () => 1;
  try {
    await assert.rejects(
      () => service.update('9007199254740993', { price: '101.00' }),
      { code: 'MEMBERSHIP_PLAN_MATERIAL_CHANGE_FORBIDDEN', status: 409 }
    );
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.MembershipPlan.findByPk = originals.findByPk;
    models.Subscription.count = originals.count;
  }
});
