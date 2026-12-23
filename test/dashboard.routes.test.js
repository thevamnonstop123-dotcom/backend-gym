'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const app = require('../src/app');
test('dashboard requires authentication', async () => {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/dashboard`);
    assert.equal(response.status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('authenticated roles receive only their service-scoped dashboard response', async (t) => {
  const { randomBytes, randomUUID } = require('node:crypto');
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_ISSUER = 'dashboard-route-test';
  process.env.JWT_AUDIENCE = 'dashboard-route-client';
  const models = require('../src/models');
  const service = require('../src/services/dashboard.service');
  const { createAccessToken } = require('../src/utils/token');
  const { getAuthConfig } = require('../src/config/env');
  const originalUser = models.User.findByPk;
  const originalSession = models.AuthSession.findOne;
  const originalGet = service.getDashboard;
  t.after(() => { models.User.findByPk = originalUser; models.AuthSession.findOne = originalSession; service.getDashboard = originalGet; });
  let role = 'Admin';
  const family = randomUUID();
  models.User.findByPk = async () => ({ userId: 41, email: 'test@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: role }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 41, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  service.getDashboard = async user => ({ role: user.role.name, userId: user.userId });
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const token = createAccessToken({ userId: 41, authVersion: 0, tokenFamily: family }, getAuthConfig());
    for (role of ['Admin', 'Receptionist', 'Accountant', 'Trainer']) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/dashboard?trainerId=999`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { data: { role, userId: 41 } });
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});
