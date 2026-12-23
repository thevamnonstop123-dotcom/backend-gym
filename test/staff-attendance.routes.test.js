'use strict';

const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const http = require('node:http');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_staff_attendance_test';
process.env.TEST_DB_NAME = 'otm_gym_staff_attendance_test_isolated';
process.env.DB_USER = 'route_test_user';
process.env['DB_PASSWORD'] = randomBytes(32).toString('hex');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_ISSUER = 'staff-attendance-test';
process.env.JWT_AUDIENCE = 'staff-attendance-test-client';

const app = require('../src/app');
const models = require('../src/models');
const ROLES = require('../src/constants/rbac/roles');
const service = require('../src/services/staff-attendance.service');
const { getAuthConfig } = require('../src/config/env');
const { createAccessToken } = require('../src/utils/token');
const tokenFamily = randomUUID();

function listen() {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

function request(server, method, pathname, token) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: server.address().port, method, path: pathname,
      headers: token ? { authorization: `Bearer ${token}` } : {} }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: body ? JSON.parse(body) : null }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('staff attendance routes require canonical role permissions', async (t) => {
  const originals = {
    userFindByPk: models.User.findByPk,
    sessionFindOne: models.AuthSession.findOne,
    list: service.listAttendances,
    get: service.getAttendance,
    create: service.createAttendance,
    deleteAttendance: service.deleteAttendance,
    log: console.error
  };
  t.after(() => {
    models.User.findByPk = originals.userFindByPk;
    models.AuthSession.findOne = originals.sessionFindOne;
    service.listAttendances = originals.list;
    service.getAttendance = originals.get;
    service.createAttendance = originals.create;
    service.deleteAttendance = originals.deleteAttendance;
    console.error = originals.log;
  });
  let role = ROLES.ADMIN;
  models.User.findByPk = async () => ({ userId: 4, email: 'staff-route@example.test', status: 'Active', authVersion: 0,
    role: { roleId: 3, name: role }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 4, tokenFamily, revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000) });
  service.listAttendances = async () => ({ data: [], pagination: { page: 1 } });
  service.getAttendance = async (id) => ({ staffWorkAttendanceId: Number(id) });
  service.createAttendance = async () => ({ staffWorkAttendanceId: 10 });
  service.deleteAttendance = async (id) => ({ message: 'deleted', staffWorkAttendanceId: Number(id) });
  console.error = () => {};
  const server = await listen();
  const token = createAccessToken({ userId: 4, authVersion: 0, tokenFamily }, getAuthConfig());
  try {
    assert.equal((await request(server, 'GET', '/api/staff-attendance')).status, 401);
    assert.equal((await request(server, 'GET', '/api/staff-attendance', token)).status, 200);
    assert.equal((await request(server, 'GET', '/api/staff-attendance/9', token)).body.data.staffWorkAttendanceId, 9);
    for (const denied of [ROLES.RECEPTIONIST, ROLES.TRAINER, ROLES.ACCOUNTANT]) {
      role = denied;
      assert.equal((await request(server, 'GET', '/api/staff-attendance', token)).status, 403);
    }
    role = ROLES.ADMIN;
    assert.equal((await request(server, 'POST', '/api/staff-attendance', token)).status, 201);
    assert.equal((await request(server, 'PATCH', '/api/staff-attendance/9', token)).status, 404);
    assert.equal((await request(server, 'DELETE', '/api/staff-attendance/9', token)).status, 200);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
