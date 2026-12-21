'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '3306', DB_NAME: 'route_dev', TEST_DB_NAME: 'route_test', DB_USER: 'route_user', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const app = require('../../src/app');
const models = require('../../src/models');
const { createAccessToken } = require('../../src/utils/token');
const { getAuthConfig } = require('../../src/config/env');
const family = randomUUID();

function request(server, method, path, token, body) {
  return new Promise((resolve, reject) => {
    const data = body && JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port: server.address().port, method, path, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}) } }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject); req.end(data);
  });
}

test('incoming routes reject anonymous and forbidden access, including payment workflow aliases', async t => {
  const oldUser = models.User.findByPk, oldSession = models.AuthSession.findOne;
  let role = 'Trainer';
  models.User.findByPk = async () => ({ userId: 41, email: 'staff@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: role }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 41, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  t.after(() => { models.User.findByPk = oldUser; models.AuthSession.findOne = oldSession; });
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = createAccessToken({ userId: 41, authVersion: 0, tokenFamily: family }, getAuthConfig());
  for (const [method, path] of [['GET','/api/members'], ['POST','/api/members/register'], ['GET','/api/subscriptions'], ['GET','/api/payments'], ['GET','/api/receipts/1'], ['GET','/api/daily-passes'], ['GET','/api/promotions']]) {
    assert.equal(await request(server, method, path), 401, `${method} ${path} anonymous`);
  }
  for (const [method, path] of [['GET','/api/members'], ['POST','/api/members/register'], ['GET','/api/subscriptions'], ['GET','/api/payments'], ['GET','/api/receipts/1'], ['GET','/api/daily-passes'], ['POST','/api/promotions']]) {
    assert.equal(await request(server, method, path, token), 403, `${method} ${path} Trainer`);
  }
  role = 'Accountant';
  assert.equal(await request(server, 'POST', '/api/payments', token, { payment_type: 'registration' }), 403);
  assert.equal(await request(server, 'POST', '/api/payments', token, { member_id: 1, new_plan_id: 2 }), 403);
});
