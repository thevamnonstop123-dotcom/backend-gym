
'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_route_test';
process.env.TEST_DB_NAME = 'otm_gym_route_test_isolated';
process.env.DB_USER = 'route_test_user';
process.env.DB_PASSWORD = 'route-test-password';
process.env.JWT_SECRET = 'route-test-signing-secret-that-is-longer-than-32-bytes';
process.env.JWT_ISSUER = 'otm-gym-route-test';
process.env.JWT_AUDIENCE = 'otm-gym-route-test-client';

const app = require('../../src/app');
const models = require('../../src/models');
const ROLES = require('../../src/constants/rbac/roles');
const attendanceService = require('../../src/services/gym-attendance.service');

const { getAuthConfig } = require('../../src/config/env');
const { createAccessToken } = require('../../src/utils/token');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';

function request(server, method, pathname, { body, token } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);

    const req = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      method,
      path: pathname,
      headers: {
        ...(payload ? {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(payload)
        } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      }
    }, (res) => {
      let responseBody = '';

      res.on('data', (chunk) => {
        responseBody += chunk;
      });

      res.on('end', () => {
        resolve({
          status: res.statusCode,
          body: JSON.parse(responseBody)
        });
      });
    });

    req.on('error', reject);
    req.end(payload);
  });
}

function listen(app_) {
  return new Promise((resolve, reject) => {
    const server = app_.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

test('Gym Attendance routes enforce authentication and Receptionist-only access', async () => {
  const original = {
    userFindByPk: models.User.findByPk,
    sessionFindOne: models.AuthSession.findOne,
    consoleError: console.error,

    listAttendances: attendanceService.listAttendances,
    getAttendance: attendanceService.getAttendance,
    checkIn: attendanceService.checkIn,
    checkOut: attendanceService.checkOut
  };

  let currentRole = ROLES.RECEPTIONIST;

  const calls = {
    list: 0,
    get: 0,
    checkIn: 0,
    checkOut: 0
  };

  models.User.findByPk = async () => ({
    userId: 41,
    email: 'route-test@example.test',
    status: 'Active',
    authVersion: 0,
    role: {
      roleId: 4,
      name: currentRole
    },
    staff: null,
    async update() {}
  });

  models.AuthSession.findOne = async () => ({
    sessionId: 1,
    userId: 41,
    tokenFamily,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000)
  });

  attendanceService.listAttendances = async (filters) => {
    calls.list++;
    return [{ attendanceId: 1, memberId: 10, ...filters }];
  };

  attendanceService.getAttendance = async (id) => {
    calls.get++;
    return { attendanceId: Number(id), memberId: 10 };
  };

  attendanceService.checkIn = async (memberId, userId) => {
    calls.checkIn++;
    return { attendanceId: 2, memberId, checkedInBy: userId };
  };

  attendanceService.checkOut = async (memberId, userId) => {
    calls.checkOut++;
    return { attendanceId: 2, memberId: Number(memberId), checkedOutBy: userId };
  };

  console.error = () => {};

  const server = await listen(app);

  const token = createAccessToken(
    { userId: 41, authVersion: 0, tokenFamily },
    getAuthConfig()
  );

  try {
    // 1. Unauthenticated requests must be rejected.
    assert.equal(
      (await request(server, 'GET', '/api/gym-attendance')).status,
      401
    );

    assert.equal(
      (await request(server, 'POST', '/api/gym-attendance/check-in', {
        body: { memberId: 10 }
      })).status,
      401
    );

    // 2. Receptionist can read attendance.
    currentRole = ROLES.RECEPTIONIST;

    const list = await request(
      server,
      'GET',
      '/api/gym-attendance',
      { token }
    );

    assert.equal(list.status, 200);
    assert.equal(list.body.success, true);
    assert.equal(calls.list, 1);

    // 3. Receptionist can view one attendance record.
    const detail = await request(
      server,
      'GET',
      '/api/gym-attendance/1',
      { token }
    );

    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.attendanceId, 1);
    assert.equal(calls.get, 1);

    // 4. Receptionist can check in.
    const checkIn = await request(
      server,
      'POST',
      '/api/gym-attendance/check-in',
      {
        token,
        body: { memberId: 10 }
      }
    );

    assert.equal(checkIn.status, 201);
    assert.equal(checkIn.body.data.memberId, 10);
    assert.equal(checkIn.body.data.checkedInBy, 41);
    assert.equal(calls.checkIn, 1);

    // 5. Receptionist can check out.
    const checkOut = await request(
      server,
      'PATCH',
      '/api/gym-attendance/check-out/10',
      { token }
    );

    assert.equal(checkOut.status, 200);
    assert.equal(checkOut.body.data.memberId, 10);
    assert.equal(checkOut.body.data.checkedOutBy, 41);
    assert.equal(calls.checkOut, 1);

    // 6. Admin, Trainer, Lead Trainer and Accountant must be denied.
    const deniedRoles = [
      ROLES.ADMIN,
      ROLES.TRAINER,
      ROLES.LEAD_TRAINER,
      ROLES.ACCOUNTANT
    ];

    for (const role of deniedRoles) {
      currentRole = role;

      const response = await request(
        server,
        'GET',
        '/api/gym-attendance',
        { token }
      );

      assert.equal(
        response.status,
        403,
        `${role} should not access Gym Attendance`
      );
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });

    models.User.findByPk = original.userFindByPk;
    models.AuthSession.findOne = original.sessionFindOne;
    console.error = original.consoleError;

    attendanceService.listAttendances = original.listAttendances;
    attendanceService.getAttendance = original.getAttendance;
    attendanceService.checkIn = original.checkIn;
    attendanceService.checkOut = original.checkOut;
  }
});
