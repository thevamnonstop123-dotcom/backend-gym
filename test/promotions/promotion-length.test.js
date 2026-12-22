'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const models = require('../../src/models');
const { createPromotion, updatePromotion } = require('../../src/services/promotion.service');

function stubPersistence(t) {
  const original = { tx: models.sequelize.transaction, findOne: models.Promotion.findOne, findByPk: models.Promotion.findByPk, create: models.Promotion.create };
  const writes = [];
  const promo = { promotion_id: 1, code: 'ORIGINAL', title: 'Original', status: 'inactive', benefit_type: 'bonus_days', bonus_days: 1, max_uses: null, used_count: 0,
    async update(values) { writes.push({ ...values }); Object.assign(this, values); }, toJSON() { return { ...this }; } };
  models.sequelize.transaction = async () => ({ LOCK: { UPDATE: 'UPDATE' }, commit: async () => {}, rollback: async () => {} });
  models.Promotion.findOne = async () => null;
  models.Promotion.findByPk = async () => promo;
  models.Promotion.create = async values => { writes.push({ ...values }); return { toJSON: () => ({ ...values, promotion_id: 1 }) }; };
  t.after(() => { models.sequelize.transaction = original.tx; models.Promotion.findOne = original.findOne; models.Promotion.findByPk = original.findByPk; models.Promotion.create = original.create; });
  return writes;
}
const base = { code: 'TEST', title: 'Test', benefitType: 'bonus_days', bonusDays: 1 };
for (const [field, limit] of [['code', 50], ['title', 120]]) {
  test(`promotion create and update enforce ${field} Unicode length`, async t => {
    const writes = stubPersistence(t);
    const valid = '😀'.repeat(limit), invalid = '😀'.repeat(limit + 1);
    await createPromotion({ ...base, [field]: `  ${valid}  ` });
    assert.equal(writes[0][field], valid);
    await updatePromotion(1, { [field]: `  ${valid}  ` });
    assert.equal(writes[1][field], valid);
    await assert.rejects(createPromotion({ ...base, [field]: invalid }), e => e.status === 400 && e.code === 'VALIDATION_ERROR');
    await assert.rejects(updatePromotion(1, { [field]: invalid }), e => e.status === 400 && e.code === 'VALIDATION_ERROR');
    assert.equal(writes.length, 2, 'invalid input must not reach create or update');
  });
}
test('promotion normalization, aliases, optional fields, and partial updates remain supported', async t => {
  const writes = stubPersistence(t);
  await createPromotion({ code: '  summer  ', title: '  Special  ', benefit_type: 'discount_amount', discount_amount: '5', targetType: 'daily pass' });
  assert.equal(writes[0].code, 'SUMMER'); assert.equal(writes[0].title, 'Special');
  assert.equal(writes[0].applicable_to, 'daily_pass'); assert.equal(writes[0].max_uses, null);
  await updatePromotion(1, { title: '  Updated  ', maxUses: 2 });
  assert.equal(writes[1].title, 'Updated'); assert.equal(writes[1].max_uses, 2); assert.equal(writes[1].code, undefined);
  await assert.rejects(createPromotion({ ...base, code: 'ß'.repeat(26) }), e => e.status === 400 && e.code === 'VALIDATION_ERROR');
  await assert.rejects(updatePromotion(1, { code: 'ß'.repeat(26) }), e => e.status === 400 && e.code === 'VALIDATION_ERROR');
  assert.equal(writes.length, 2, 'length is checked after uppercase expansion');
});

test('mounted promotion routes return 400 before persistence for oversized inputs', async t => {
  const writes = stubPersistence(t);
  const app = require('../../src/app');
  const { createAccessToken } = require('../../src/utils/token');
  const { getAuthConfig } = require('../../src/config/env');
  const oldUser = models.User.findByPk, oldSession = models.AuthSession.findOne, family = randomUUID();
  models.User.findByPk = async () => ({ userId: 1, email: 'test@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: 'Admin' }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 1, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  t.after(() => { models.User.findByPk = oldUser; models.AuthSession.findOne = oldSession; });
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = createAccessToken({ userId: 1, authVersion: 0, tokenFamily: family }, getAuthConfig());
  async function request(method, path, body) { return new Promise((resolve, reject) => { const req = http.request({ host: '127.0.0.1', port: server.address().port, path, method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } }, res => { let data = ''; res.on('data', chunk => data += chunk); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) })); }); req.on('error', reject); req.end(JSON.stringify(body)); }); }
  for (const [method, path, field, limit] of [['POST','/api/promotions','code',50], ['POST','/api/promotions','title',120], ['PUT','/api/promotions/1','code',50], ['PUT','/api/promotions/1','title',120]]) {
    const response = await request(method, path, { ...(method === 'POST' ? base : {}), [field]: '😀'.repeat(limit + 1) });
    assert.equal(response.status, 400, `${method} ${field}`); assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(writes.length, 0);
  const valid = await request('POST', '/api/promotions', { ...base, code: '  example  ', title: '  Example  ' });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.success, true);
  assert.equal(valid.body.data.code, 'EXAMPLE');
  assert.equal(valid.body.data.title, 'Example');
  assert.equal(writes.length, 1);
});
