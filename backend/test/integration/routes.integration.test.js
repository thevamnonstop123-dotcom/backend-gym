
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
const { getAuthConfig } = require('../../src/config/env');
const { createAccessToken } = require('../../src/utils/token');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';

function request(server, method, pathname, { body, token } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request_ = http.request(
      {
        host: '127.0.0.1',
        port: server.address().port,
        method,
        path: pathname,
        headers: {
          ...((method === 'POST' && ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'].includes(pathname))
            ? { 'x-csrf-protection': '1' }
            : {}),
          ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {})
        }
      },
      (response) => {
        let responseBody = '';
        response.on('data', (chunk) => { responseBody += chunk; });
        response.on('end', () => resolve({
          status: response.statusCode,
          headers: response.headers,
          body: JSON.parse(responseBody)
        }));
      }
    );
    request_.on('error', reject);
    request_.end(payload);
  });
}

function rawRequest(server, method, pathname, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const request_ = http.request(
      {
        host: '127.0.0.1',
        port: server.address().port,
        method,
        path: pathname,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          ...headers
        }
      },
      (response) => {
        let responseBody = '';
        response.on('data', (chunk) => { responseBody += chunk; });
        response.on('end', () => resolve({
          status: response.statusCode,
          headers: response.headers,
          body: JSON.parse(responseBody)
        }));
      }
    );
    request_.on('error', reject);
    request_.end(body);
  });
}

function listen(app_) {
  return new Promise((resolve, reject) => {
    const server = app_.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

test('router-level protection preserves public auth routes and role policies', async () => {
  const original = {
    transaction: models.sequelize.transaction,
    userFindByPk: models.User.findByPk,
    userFindOne: models.User.findOne,
    userFindAndCountAll: models.User.findAndCountAll,
    userCreate: models.User.create,
    roleFindOne: models.Role.findOne,
    roleFindAll: models.Role.findAll,
    sessionFindOne: models.AuthSession.findOne,
    sessionUpdate: models.AuthSession.update,
    consoleError: console.error
  };
  let currentRole = ROLES.ADMIN;

  models.sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });
  models.User.findByPk = async () => ({
    userId: 41,
    email: 'route-test@example.test',
    status: 'Active',
    authVersion: 0,
    role: { roleId: 1, name: currentRole },
    staff: null,
    async update() {}
  });
  models.User.findOne = async () => null;
  models.User.findAndCountAll = async () => ({
    count: 1,
    rows: [{
      userId: 43,
      email: 'unlinked@example.test',
      status: 'Active',
      passwordHash: 'must-not-be-returned',
      authVersion: 8,
      role: { roleId: 2, name: ROLES.RECEPTIONIST }
    }]
  });
  models.User.create = async ({ email, roleId }) => ({ userId: 42, email, roleId });
  models.Role.findOne = async ({ where }) => ({ roleId: 1, name: where.name });
  models.Role.findAll = async () => [...Object.values(ROLES)].sort().map((name, index) => ({
    roleId: index + 1,
    name
  }));
  models.AuthSession.findOne = async () => ({
    sessionId: 1,
    userId: 41,
    tokenFamily,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000)
  });
  models.AuthSession.update = async () => [1];
  console.error = () => {};

  const server = await listen(app);
  const accessToken = createAccessToken(
    { userId: 41, authVersion: 0, tokenFamily },
    getAuthConfig()
  );

  try {
    assert.equal((await request(server, 'POST', '/api/auth/login', { body: {} })).status, 400);
    const malformedLogin = await rawRequest(
      server,
      'POST',
      '/api/auth/login',
      '{',
      { 'x-csrf-protection': '1' }
    );
    assert.equal(malformedLogin.status, 400);
    assert.equal(malformedLogin.headers['cache-control'], 'no-store');
    assert.equal(malformedLogin.body.error.code, 'INVALID_JSON');
    assert.equal((await request(server, 'POST', '/api/auth/refresh')).status, 401);
    assert.equal((await request(server, 'POST', '/api/auth/logout')).status, 200);
    assert.equal((await request(server, 'GET', '/api/auth/me')).status, 401);
    assert.equal((await request(server, 'POST', '/api/auth/logout-all')).status, 401);
    assert.equal((await request(server, 'GET', '/api/roles')).status, 401);
    assert.equal((await request(server, 'GET', '/api/users/unlinked')).status, 401);

    for (const role of Object.values(ROLES)) {
      currentRole = role;
      assert.equal(
        (await request(server, 'POST', '/api/auth/logout-all', { token: accessToken })).status,
        200
      );
    }

    currentRole = ROLES.RECEPTIONIST;
    assert.equal(
      (await request(server, 'GET', '/api/roles', { token: accessToken })).status,
      403
    );
    assert.equal(
      (await request(server, 'GET', '/api/users/unlinked', { token: accessToken })).status,
      403
    );
    assert.equal(
      (await request(server, 'POST', '/api/users', {
        token: accessToken,
        body: { email: 'new@example.test', password: 'password8', role: ROLES.TRAINER }
      })).status,
      403
    );

    currentRole = ROLES.ADMIN;
    const roles = await request(server, 'GET', '/api/roles', { token: accessToken });
    assert.equal(roles.status, 200);
    assert.deepEqual(roles.body.data.roles, [
      { roleId: 1, name: ROLES.ACCOUNTANT },
      { roleId: 2, name: ROLES.ADMIN },
      { roleId: 3, name: ROLES.LEAD_TRAINER },
      { roleId: 4, name: ROLES.RECEPTIONIST },
      { roleId: 5, name: ROLES.TRAINER }
    ]);

    const unlinked = await request(server, 'GET', '/api/users/unlinked?page=1&limit=10', {
      token: accessToken
    });
    assert.equal(unlinked.status, 200);
    assert.deepEqual(unlinked.body.data.pagination, {
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1
    });
    assert.deepEqual(unlinked.body.data.users, [{
      userId: 43,
      email: 'unlinked@example.test',
      status: 'Active',
      role: { roleId: 2, name: ROLES.RECEPTIONIST }
    }]);
    assert.equal(JSON.stringify(unlinked.body).includes('passwordHash'), false);
    assert.equal(JSON.stringify(unlinked.body).includes('authVersion'), false);
    assert.equal(
      (await request(server, 'GET', '/api/users/unlinked?limit=101', {
        token: accessToken
      })).status,
      400
    );

    assert.equal(
      (await request(server, 'POST', '/api/users', {
        token: accessToken,
        body: { email: 'new@example.test', password: 'password8', role: ROLES.TRAINER }
      })).status,
      201
    );
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    models.sequelize.transaction = original.transaction;
    models.User.findByPk = original.userFindByPk;
    models.User.findOne = original.userFindOne;
    models.User.findAndCountAll = original.userFindAndCountAll;
    models.User.create = original.userCreate;
    models.Role.findOne = original.roleFindOne;
    models.Role.findAll = original.roleFindAll;
    models.AuthSession.findOne = original.sessionFindOne;
    models.AuthSession.update = original.sessionUpdate;
    console.error = original.consoleError;
  }
});