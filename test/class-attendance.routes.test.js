'use strict';

const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const http = require('node:http');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_class_attendance_route_test';
process.env.TEST_DB_NAME = 'otm_gym_class_attendance_route_test_isolated';
process.env.DB_USER = 'class_attendance_route_user';
process.env['DB_PASSWORD'] = randomBytes(32).toString('hex');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_ISSUER = 'class-attendance-route-test';
process.env.JWT_AUDIENCE = 'class-attendance-route-test-client';

const app = require('../src/app');
const models = require('../src/models');
const ROLES = require('../src/constants/rbac/roles');
const service = require('../src/services/class-attendance.service');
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

function request(server, method, pathname, token, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request({
      host: '127.0.0.1', port: server.address().port, method, path: pathname,
      headers: {
        ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      }
    }, (res) => {
      let response = '';
      res.on('data', (chunk) => { response += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(response) }));
    });
    req.on('error', reject);
    req.end(payload);
  });
}

test('Class Attendance routes enforce read and write permission policies', async (t) => {
  const originals = {
    userFindByPk: models.User.findByPk,
    sessionFindOne: models.AuthSession.findOne,
    methods: Object.fromEntries([
      'listAttendances', 'getAttendance', 'recordMemberAttendance',
      'recordGuestAttendance', 'updateAttendanceStatus'
    ].map((name) => [name, service[name]])),
    consoleError: console.error
  };
  t.after(() => {
    models.User.findByPk = originals.userFindByPk;
    models.AuthSession.findOne = originals.sessionFindOne;
    Object.assign(service, originals.methods);
    console.error = originals.consoleError;
  });

  let currentRole = ROLES.RECEPTIONIST;
  models.User.findByPk = async () => ({
    userId: 41, email: 'class-attendance-route@example.test', status: 'Active', authVersion: 0,
    role: { roleId: 3, name: currentRole }, staff: null
  });
  models.AuthSession.findOne = async () => ({
    sessionId: 1, userId: 41, tokenFamily, revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000)
  });
  service.listAttendances = async () => ({ data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
  service.getAttendance = async (id) => ({ classAttendanceId: Number(id) });
  service.recordMemberAttendance = async () => ({ classAttendanceId: 2 });
  service.recordGuestAttendance = async () => ({ classAttendanceId: 3 });
  service.updateAttendanceStatus = async (id, status) => ({ classAttendanceId: Number(id), status });
  console.error = () => {};

  const server = await listen();
  const token = createAccessToken({ userId: 41, authVersion: 0, tokenFamily }, getAuthConfig());
  try {
    assert.equal((await request(server, 'GET', '/api/class-attendance', null)).status, 401);
    assert.equal((await request(server, 'GET', '/api/class-attendance', token)).status, 200);
    assert.equal((await request(server, 'GET', '/api/class-attendance/1', token)).status, 200);
    assert.equal((await request(server, 'POST', '/api/class-attendance/member', token, { classId: 2 })).status, 201);
    assert.equal((await request(server, 'POST', '/api/class-attendance/guest', token, { classId: 2 })).status, 201);
    assert.equal((await request(server, 'PATCH', '/api/class-attendance/1/status', token, { status: 'missed' })).status, 200);

    currentRole = ROLES.TRAINER;
    assert.equal((await request(server, 'GET', '/api/class-attendance', token)).status, 200);
    assert.equal((await request(server, 'POST', '/api/class-attendance/member', token, { classId: 2 })).status, 403);
    assert.equal((await request(server, 'PATCH', '/api/class-attendance/1/status', token, { status: 'missed' })).status, 403);

    currentRole = ROLES.ACCOUNTANT;
    assert.equal((await request(server, 'GET', '/api/class-attendance', token)).status, 403);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
