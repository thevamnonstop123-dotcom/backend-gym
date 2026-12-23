'use strict';
// These unit tests isolate existing payment workflows; notification behavior is tested separately.
require('../src/services/notification.service').createEvent = async () => null;
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const { createPaymentRecord } = require('../src/services/payment.service');
const { createPromotion, updatePromotion } = require('../src/services/promotion.service');

test('payment creation enforces Unicode character limits and preserves optional values', async () => {
  const original = models.Payment.create;
  let calls = 0;
  models.Payment.create = async (values) => { calls++; return { ...values, payment_id: calls }; };
  const tx = {};
  const payload = { receipt_no: 'fixture', amount: 1, payment_method: 'cash' };
  try {
    const valid = await createPaymentRecord({ ...payload, item_name_snapshot: '😀'.repeat(255), reference_id: '😀'.repeat(120) }, tx);
    assert.equal(valid.item_name_snapshot, '😀'.repeat(255));
    assert.equal(valid.reference_id, '😀'.repeat(120));
    const optional = await createPaymentRecord({ ...payload, item_name_snapshot: ' ', reference_id: null }, tx);
    assert.equal(optional.item_name_snapshot, null);
    assert.equal(optional.reference_id, null);
    for (const [field, count] of [['item_name_snapshot', 256], ['reference_id', 121]]) {
      await assert.rejects(createPaymentRecord({ ...payload, [field]: '😀'.repeat(count) }, tx), (error) => error.statusCode === 400 && error.message.includes(field));
    }
    assert.equal(calls, 2);
  } finally { models.Payment.create = original; }
});

test('promotion create and update enforce signed INT bounds without changing optional values', async () => {
  const original = { transaction: models.sequelize.transaction, findOne: models.Promotion.findOne, findByPk: models.Promotion.findByPk, create: models.Promotion.create };
  const tx = { LOCK: { UPDATE: 'UPDATE' }, commit: async () => {}, rollback: async () => {} };
  let writes = [];
  const promo = { code: 'TEST', status: 'inactive', benefit_type: 'bonus_days', bonus_days: 1, max_uses: null, used_count: 0, update: async (v) => { writes.push(v); Object.assign(promo, v); }, toJSON() { return { ...this }; } };
  models.sequelize.transaction = async () => tx;
  models.Promotion.findOne = async () => null;
  models.Promotion.findByPk = async () => promo;
  models.Promotion.create = async (v) => { writes.push(v); return { toJSON: () => v }; };
  const input = { code: 'TEST', title: 'Test', benefitType: 'bonus_days', bonusDays: 2147483647, maxUses: 2147483647 };
  try {
    await createPromotion(input);
    await updatePromotion(1, { bonusDays: 2147483647, maxUses: 2147483647 });
    assert.equal(writes[0].bonus_days, 2147483647);
    assert.equal(writes[1].max_uses, 2147483647);
    for (const field of ['bonusDays', 'maxUses']) {
      await assert.rejects(createPromotion({ ...input, [field]: 2147483648 }), (e) => e.status === 400);
      await assert.rejects(updatePromotion(1, { [field]: 2147483648 }), (e) => e.status === 400);
    }
    assert.equal(writes.length, 2);
    await createPromotion({ code: 'TEST', title: 'Test', benefitType: 'discount_amount', discountAmount: '1' });
    assert.equal(writes[2].bonus_days, null);
    assert.equal(writes[2].max_uses, null);
    await updatePromotion(1, { title: 'Updated' });
    assert.equal(writes[3].max_uses, 2147483647);
    await assert.rejects(createPromotion({ ...input, bonusDays: 0 }), (e) => e.status === 400);
    await assert.rejects(updatePromotion(1, { maxUses: 0 }), (e) => e.status === 400);
  } finally { models.sequelize.transaction = original.transaction; models.Promotion.findOne = original.findOne; models.Promotion.findByPk = original.findByPk; models.Promotion.create = original.create; }
});

test('promotion model uses signed integer columns', () => {
  assert.equal(models.Promotion.rawAttributes.bonus_days.type.toSql(), 'INTEGER');
  assert.equal(models.Promotion.rawAttributes.max_uses.type.toSql(), 'INTEGER');
});

test('member balance settlement preserves a maximum plan name and the generated suffixes', async () => {
  const { settleMemberBalanceService } = require('../src/services/memberLifecycle.service');
  const original = { transaction: models.sequelize.transaction, paymentFind: models.Payment.findByPk, paymentFindOne: models.Payment.findOne, paymentMax: models.Payment.max, paymentCreate: models.Payment.create, memberFind: models.Member.findByPk, memberMax: models.Member.max, subMax: models.Subscription.max };
  let rolledBack = false;
  const tx = { LOCK: { UPDATE: 'UPDATE' }, commit: async () => {}, rollback: async () => { rolledBack = true; } };
  const name = '😀'.repeat(100);
  const payment = { payment_id: 1, member_id: 1, payment_type: 'registration', item_name_snapshot: `${name} (Registration)`, remaining_amount: 50, amount: 10, update: async () => {} };
  models.sequelize.transaction = async () => tx;
  models.Payment.findByPk = async () => payment;
  models.Payment.findOne = async () => null;
  models.Payment.max = models.Member.max = models.Subscription.max = async () => 0;
  models.Member.findByPk = async () => ({ member_id: 1, status: 'active' });
  let writes = 0;
  models.Payment.create = async (values) => { writes++; return { ...values, payment_id: writes }; };
  try {
    const result = await settleMemberBalanceService(1, { payment_id: 1, settle_amount: 10 });
    assert.equal(result.settlement_payment.item_name_snapshot, `${name} (Registration) (Settlement)`);
    payment.item_name_snapshot = '😀'.repeat(255);
    await assert.rejects(settleMemberBalanceService(1, { payment_id: 1, settle_amount: 10 }), (error) => error.statusCode === 400 && error.message.includes('item_name_snapshot'));
    assert.equal(writes, 1);
    assert.equal(rolledBack, true);
  } finally {
    models.sequelize.transaction = original.transaction; models.Payment.findByPk = original.paymentFind; models.Payment.findOne = original.paymentFindOne; models.Payment.max = original.paymentMax; models.Payment.create = original.paymentCreate; models.Member.findByPk = original.memberFind; models.Member.max = original.memberMax; models.Subscription.max = original.subMax;
  }
});

test('membership plan validator accepts a 100 character Unicode name', () => {
  const validator = require('../src/validators/membership-plan.validator');
  const req = { body: { name: '😀'.repeat(100), durationMonths: 1, price: '1.00' } };
  let error;
  validator.validateCreateMembershipPlan(req, {}, (value) => { error = value; });
  assert.ifError(error);
  assert.equal(req.validated.body.name, req.body.name);
});
