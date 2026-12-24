'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const { UniqueConstraintError } = require('sequelize');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const app = require('../src/app');
const models = require('../src/models');
const { createAccessToken } = require('../src/utils/token');
const { getAuthConfig } = require('../src/config/env');

test('mounted daily-pass routes map database tier conflicts safely', async t => {
  const family = randomUUID();
  const original = { user: models.User.findByPk, session: models.AuthSession.findOne, create: models.DailyPass.create, find: models.DailyPass.findByPk, count: models.Payment.count, transaction: models.sequelize.transaction };
  let mode = 'success', rollbacks = 0, commits = 0;
  models.User.findByPk = async () => ({ userId: 1, email: 'test@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: 'Admin' }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 1, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  const sensitive = 'SELECT SECRET_FROM_INTERNAL_DATABASE';
  function failIfNeeded() { if (mode === 'duplicate') throw new UniqueConstraintError({ message: sensitive }); if (mode === 'unexpected') throw new Error(sensitive); }
  models.DailyPass.create = async values => { failIfNeeded(); return { get: () => ({ ...values, daily_pass_id: 1 }) }; };
  const record = { daily_pass_id: 1, tier: 'express', price: '20.00', status: 'inactive', announced: false, get() { return { ...this }; }, async update(values) { failIfNeeded(); Object.assign(this, values); } };
  models.DailyPass.findByPk = async () => record;
  models.Payment.count = async () => 0;
  models.sequelize.transaction = async () => ({ LOCK: { UPDATE: 'UPDATE' }, async commit() { commits++; }, async rollback() { rollbacks++; } });
  t.after(() => { models.User.findByPk = original.user; models.AuthSession.findOne = original.session; models.DailyPass.create = original.create; models.DailyPass.findByPk = original.find; models.Payment.count = original.count; models.sequelize.transaction = original.transaction; });
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = createAccessToken({ userId: 1, authVersion: 0, tokenFamily: family }, getAuthConfig());
  async function request(method, path, body) { return new Promise((resolve, reject) => { const req = http.request({ host: '127.0.0.1', port: server.address().port, path, method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } }, res => { let data = ''; res.on('data', chunk => data += chunk); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) })); }); req.on('error', reject); req.end(JSON.stringify(body)); }); }
  const create = () => request('POST', '/api/daily-pass-plans', { tier: 'EXPRESS', price: '20.00' });
  const update = () => request('PATCH', '/api/daily-pass-plans/1', { tier: 'standard' });
  await t.test('duplicate create returns safe 409', async () => { mode = 'duplicate'; const r = await create(); assert.equal(r.status, 409); assert.deepEqual(r.body, { error: { code: 'DAILY_PASS_TIER_ALREADY_EXISTS', message: 'Tier "express" already exists' } }); assert.ok(!JSON.stringify(r.body).includes(sensitive)); });
  await t.test('duplicate update rolls back and returns safe 409', async () => { mode = 'duplicate'; const r = await update(); assert.equal(r.status, 409); assert.deepEqual(r.body, { error: { code: 'DAILY_PASS_TIER_ALREADY_EXISTS', message: 'Tier "standard" already exists' } }); assert.equal(rollbacks, 1); assert.equal(record.tier, 'express'); assert.ok(!JSON.stringify(r.body).includes(sensitive)); });
  await t.test('successful create and update retain their response contract', async () => { mode = 'success'; const c = await create(); assert.equal(c.status, 201); assert.equal(c.body.data.tier, 'express'); const u = await update(); assert.equal(u.status, 200); assert.equal(u.body.data.tier, 'standard'); assert.equal(commits, 1); });
  await t.test('unexpected persistence errors remain generic 500s', async () => { record.tier = 'express'; mode = 'unexpected'; for (const r of [await create(), await update()]) { assert.equal(r.status, 500); assert.deepEqual(r.body, { error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } }); assert.ok(!JSON.stringify(r.body).includes(sensitive)); } assert.equal(rollbacks, 2); });
});
