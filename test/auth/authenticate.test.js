'use strict';

const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const test = require('node:test');
const { createAccessToken, verifyAccessToken } = require('../../src/utils/token');
const authenticateModule = require('../../src/middleware/auth/authenticate');
const { createCurrentUserHandler } = require('../../src/controllers/auth.controller');

const {
  AuthenticationRequiredError,
  AuthenticationUnavailableError,
  createAuthenticate
} = authenticateModule;

const authConfig = Object.freeze({
  jwtSecret: 'test-signing-secret-that-is-longer-than-32-bytes',
  jwtIssuer: 'otm-gym-test',
  jwtAudience: 'otm-gym-test-client',
  accessTokenLifetime: '15m'
});

const claims = Object.freeze({
  userId: 41,
  authVersion: 3,
  tokenFamily: 'c4d5f81d-04eb-43f9-b756-0e82119077ea'
});

function createUser(overrides = {}) {
  return {
    userId: 41,
    email: 'admin@example.test',
    status: 'Active',
    authVersion: 3,
    role: { roleId: 1, name: 'Admin' },
    staff: null,
    ...overrides
  };
}

function createMiddleware({
  user = createUser(),
  session = {
    sessionId: 1,
    userId: 41,
    tokenFamily: claims.tokenFamily,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000)
  },
  error
} = {}) {
  const calls = { userLookup: 0, sessionLookup: 0 };
  const middleware = createAuthenticate({
    getAuthConfig: () => authConfig,
    models: {
      Role: {},
      Staff: {},
      User: {
        async findByPk() {
          calls.userLookup += 1;
          if (error) throw error;
          return user;
        }
      },
      AuthSession: {
        async findOne() {
          calls.sessionLookup += 1;
          if (error) throw error;
          return session;
        }
      }
    }
  });
  return { middleware, calls };
}

function bearerToken(overrides = {}) {
  return createAccessToken({ ...claims, ...overrides }, authConfig);
}

async function runMiddleware(middleware, authorization) {
  const req = { headers: authorization === undefined ? {} : { authorization } };
  let nextError;
  await middleware(req, {}, (error) => { nextError = error; });
  return { req, nextError };
}

test('verifyAccessToken verifies HS256 claims and rejects invalid JWT inputs', () => {
  const valid = bearerToken();
  assert.deepEqual(verifyAccessToken(valid, authConfig), claims);

  const wrongSignature = jwt.sign({ authVersion: 3, tokenFamily: claims.tokenFamily }, 'wrong-secret', {
    algorithm: 'HS256', subject: '41', issuer: authConfig.jwtIssuer, audience: authConfig.jwtAudience
  });
  const expired = jwt.sign({ authVersion: 3, tokenFamily: claims.tokenFamily }, authConfig.jwtSecret, {
    algorithm: 'HS256', subject: '41', issuer: authConfig.jwtIssuer, audience: authConfig.jwtAudience, expiresIn: -1
  });
  const wrongIssuer = jwt.sign({ authVersion: 3, tokenFamily: claims.tokenFamily }, authConfig.jwtSecret, {
    algorithm: 'HS256', subject: '41', issuer: 'wrong-issuer', audience: authConfig.jwtAudience
  });
  const wrongAudience = jwt.sign({ authVersion: 3, tokenFamily: claims.tokenFamily }, authConfig.jwtSecret, {
    algorithm: 'HS256', subject: '41', issuer: authConfig.jwtIssuer, audience: 'wrong-audience'
  });
  const badClaims = jwt.sign({ authVersion: '3', tokenFamily: 'not-a-uuid' }, authConfig.jwtSecret, {
    algorithm: 'HS256', subject: 'not-an-id', issuer: authConfig.jwtIssuer, audience: authConfig.jwtAudience
  });

  for (const token of [wrongSignature, expired, wrongIssuer, wrongAudience, badClaims]) {
    assert.throws(() => verifyAccessToken(token, authConfig));
  }
});

test('authentication accepts a valid active account and attaches only safe current data', async () => {
  const { middleware, calls } = createMiddleware();
  const { req, nextError } = await runMiddleware(middleware, `Bearer ${bearerToken()}`);

  assert.equal(nextError, undefined);
  assert.deepEqual(req.user, {
    userId: 41,
    email: 'admin@example.test',
    role: { roleId: 1, name: 'Admin' }
  });
  assert.deepEqual(calls, { userLookup: 1, sessionLookup: 1 });
});

test('an existing access token uses the current database role on each protected request', async () => {
  const user = createUser({ role: { roleId: 2, name: 'Receptionist' } });
  const { middleware } = createMiddleware({ user });
  const token = `Bearer ${bearerToken()}`;

  const firstRequest = await runMiddleware(middleware, token);
  assert.equal(firstRequest.nextError, undefined);
  assert.equal(firstRequest.req.user.role.name, 'Receptionist');

  user.role = { roleId: 4, name: 'Accountant' };
  const secondRequest = await runMiddleware(middleware, token);
  assert.equal(secondRequest.nextError, undefined);
  assert.equal(secondRequest.req.user.role.name, 'Accountant');
});

test('authentication rejects missing or malformed Bearer headers before database lookup', async () => {
  for (const authorization of [undefined, 'Bearer', 'Basic abc', `Bearer ${bearerToken()} extra`]) {
    const { middleware, calls } = createMiddleware();
    const { nextError } = await runMiddleware(middleware, authorization);
    assert.ok(nextError instanceof AuthenticationRequiredError);
    assert.deepEqual(calls, { userLookup: 0, sessionLookup: 0 });
  }
});

test('authentication rejects invalid tokens before database lookup', async () => {
  const { middleware, calls } = createMiddleware();
  const { nextError } = await runMiddleware(middleware, 'Bearer invalid.jwt.value');
  assert.ok(nextError instanceof AuthenticationRequiredError);
  assert.deepEqual(calls, { userLookup: 0, sessionLookup: 0 });
});

test('authentication rejects inactive users, inactive staff, auth-version mismatches, and unknown roles', async () => {
  for (const user of [
    createUser({ status: 'Inactive' }),
    createUser({ staff: { status: 'Inactive' } }),
    createUser({ authVersion: 4 }),
    createUser({ role: { roleId: 99, name: 'Unknown' } })
  ]) {
    const { middleware, calls } = createMiddleware({ user });
    const { nextError } = await runMiddleware(middleware, `Bearer ${bearerToken()}`);
    assert.ok(nextError instanceof AuthenticationRequiredError);
    assert.equal(calls.sessionLookup, 0);
  }
});

test('authentication rejects missing, revoked, expired, or cross-user sessions', async () => {
  for (const session of [
    null,
    { userId: 41, tokenFamily: claims.tokenFamily, revokedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) },
    { userId: 41, tokenFamily: claims.tokenFamily, revokedAt: null, expiresAt: new Date(Date.now() - 1) },
    { userId: 99, tokenFamily: claims.tokenFamily, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }
  ]) {
    const { middleware } = createMiddleware({ session });
    const { nextError } = await runMiddleware(middleware, `Bearer ${bearerToken()}`);
    assert.ok(nextError instanceof AuthenticationRequiredError);
  }
});

test('authentication passes the current user, token family, and session validity filters to Sequelize', async () => {
  let userId;
  let sessionWhere;
  const middleware = createAuthenticate({
    getAuthConfig: () => authConfig,
    models: {
      Role: {}, Staff: {},
      User: { async findByPk(id) { userId = id; return createUser(); } },
      AuthSession: {
        async findOne({ where }) {
          sessionWhere = where;
          return {
            sessionId: 1,
            userId: claims.userId,
            tokenFamily: claims.tokenFamily,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000)
          };
        }
      }
    }
  });
  const { nextError } = await runMiddleware(middleware, `Bearer ${bearerToken()}`);
  assert.equal(nextError, undefined);
  assert.equal(userId, claims.userId);
  assert.equal(sessionWhere.userId, claims.userId);
  assert.equal(sessionWhere.tokenFamily, claims.tokenFamily);
  assert.equal(sessionWhere.revokedAt, null);
  assert.ok(sessionWhere.expiresAt);
});

test('unexpected configuration and database failures remain server errors', async () => {
  const configurationFailure = createAuthenticate({ getAuthConfig: () => { throw new Error('configuration unavailable'); } });
  const configurationResult = await runMiddleware(configurationFailure, `Bearer ${bearerToken()}`);
  assert.ok(configurationResult.nextError instanceof AuthenticationUnavailableError);
  assert.equal(configurationResult.nextError.message, 'Unable to verify authentication. Please try again later.');

  const { middleware } = createMiddleware({ error: new Error('database unavailable') });
  const databaseResult = await runMiddleware(middleware, `Bearer ${bearerToken()}`);
  assert.ok(databaseResult.nextError instanceof AuthenticationUnavailableError);
});

test('GET /api/auth/me handler returns only safe authenticated user data', () => {
  const handler = createCurrentUserHandler();
  const calls = {};
  const response = {
    status(status) { calls.status = status; return this; },
    json(body) { calls.body = body; return this; }
  };
  const user = { userId: 41, email: 'admin@example.test', role: { roleId: 1, name: 'Admin' } };
  handler({ user }, response);
  assert.equal(calls.status, 200);
  assert.deepEqual(calls.body, { data: { user } });
  assert.equal(JSON.stringify(calls.body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(calls.body).includes('tokenHash'), false);
});
