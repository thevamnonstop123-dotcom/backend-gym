'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_NAME: 'route_dev', TEST_DB_NAME: 'route_test', DB_USER: 'route_user', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const app = require('../src/app');
const models = require('../src/models');
const { createAccessToken } = require('../src/utils/token');
const { getAuthConfig } = require('../src/config/env');
function request(server, method, path, token, body) {
  return new Promise((resolve, reject) => {
    const payload = body && JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port: server.address().port, path, method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(payload ? { 'content-type': 'application/json' } : {}) } }, res => {
      let data = ''; res.on('data', chunk => { data += chunk; }); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
    }); req.on('error', reject); req.end(payload);
  });
}
test('member routes require authentication, enforce roles and retain the submitted envelope', async t => {
  const family = randomUUID(); let role = 'Admin';
  const originalUser = models.User.findByPk, originalSession = models.AuthSession.findOne, originalMembers = models.Member.findAndCountAll;
  t.after(() => { models.User.findByPk = originalUser; models.AuthSession.findOne = originalSession; models.Member.findAndCountAll = originalMembers; });
  models.User.findByPk = async () => ({ userId: 1, email: 'test@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: role }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 1, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  models.Member.findAndCountAll = async () => ({ count: 1, rows: [{ get: () => ({ memberId: '2', fullName: 'Member' }) }] });
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = createAccessToken({ userId: 1, authVersion: 0, tokenFamily: family }, getAuthConfig());
  assert.equal((await request(server, 'GET', '/api/members')).status, 401);
  assert.deepEqual(await request(server, 'GET', '/api/members', token), { status: 200, body: { data: [{ member_id: '2', full_name: 'Member' }], total: 1, page: 1, limit: 50 } });
  role = 'Receptionist'; assert.equal((await request(server, 'GET', '/api/members', token)).status, 200);
  role = 'Accountant'; assert.equal((await request(server, 'GET', '/api/members', token)).status, 200); assert.equal((await request(server, 'PATCH', '/api/members/2/status', token, { status: 'inactive' })).status, 403);
  role = 'Trainer'; assert.equal((await request(server, 'GET', '/api/members', token)).status, 403);
});
