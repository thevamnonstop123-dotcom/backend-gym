'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '' });
test('shared registry binds the imported canonical model keys without duplicate foreign attributes', () => {
  const models = require('../src/models');
  assert.equal(models.Subscription.associations.member.foreignKey, 'member_id');
  assert.equal(models.Subscription.associations.member.targetKey, 'member_id');
  assert.equal(models.Payment.associations.member.foreignKey, 'member_id');
  assert.equal(models.Payment.associations.settledFromPayment.foreignKey, 'settled_from_payment_id');
  assert.equal(models.ClassBooking.associations.member.targetKey, 'member_id');
  for (const model of Object.values(models).filter(x => x?.rawAttributes)) {
    const fields = Object.values(model.rawAttributes).map(a => a.field);
    assert.equal(new Set(fields).size, fields.length, `${model.name} has duplicate mapped columns`);
  }
});
