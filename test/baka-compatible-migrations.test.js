'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const subscriptions = require('../src/database/migrations/015-create-subscriptions');
const payments = require('../src/database/migrations/016-create-payments');

test('consolidated tables retain Baka subscription and payment fields', async () => {
  const subscriptionCalls = await runMigration(subscriptions);
  const subscription = tableDefinition(subscriptionCalls, 'subscriptions');
  assert.equal(subscription.subscription_code.allowNull, true);
  assert.equal(subscription.subscription_code.unique, true);
  assert.equal(typeInfo(subscription.subscription_code).key, 'STRING');
  assert.deepEqual(typeInfo(subscription.subscription_code).args, [30]);

  const paymentCalls = await runMigration(payments);
  const payment = tableDefinition(paymentCalls, 'payments');
  assert.equal(typeInfo(payment.pending_registration_data).key, 'JSON');
  assert.deepEqual(typeInfo(payment.status).values, [
    'pending', 'partial', 'paid', 'failed', 'refunded'
  ]);
  assert.equal(payment.status.defaultValue, 'pending');
});
