'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition } = require('./migration-test-utils');
const payments = require('../src/database/migrations/016-create-payments');
const plans = require('../src/database/migrations/007-create-membership-plans');
const passes = require('../src/database/migrations/008-create-daily-passes');

Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_NAME: 'offline',
  TEST_DB_NAME: 'offline_test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '1',
  DB_USER: 'offline',
  DB_PASSWORD: ''
});

test('fresh teammate-first tables omit the removed currency columns', async () => {
  const payment = tableDefinition(await runMigration(payments), 'payments');
  const plan = tableDefinition(await runMigration(plans), 'membership_plans');
  const pass = tableDefinition(await runMigration(passes), 'daily_passes');
  assert.equal(payment.currency, undefined);
  assert.equal(plan.currency, undefined);
  assert.equal(pass.currency, undefined);

  const { Payment, MembershipPlan, DailyPass } = require('../src/models');
  assert.equal(Payment.rawAttributes.currency, undefined);
  assert.equal(MembershipPlan.rawAttributes.currency, undefined);
  assert.equal(DailyPass.rawAttributes.currency, undefined);
});
