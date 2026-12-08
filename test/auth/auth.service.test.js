'use strict';

const assert = require('node:assert/strict');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const test = require('node:test');
const {
  AuthenticationError,
  login
} = require('../../src/services/auth.service');
const {
  ARGON2_OPTIONS,
  DUMMY_PASSWORD_HASH,
  hashPassword
} = require('../../src/utils/password');
const { hashRefreshToken } = require('../../src/utils/token');

const authConfig = Object.freeze({
  jwtSecret: 'test-signing-secret-that-is-longer-than-32-bytes',
  jwtIssuer: 'otm-gym-test',
  jwtAudience: 'otm-gym-test-client',
  accessTokenLifetime: '15m',
  refreshTokenLifetime: '7d',
  refreshTokenLifetimeSeconds: 604800,
  refreshCookie: Object.freeze({
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 604800000
  })
});

function createDependencies({ user, role, staff = null }) {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const sessions = [];

  return {
    sessions,
    dependencies: {
      authConfig,
      models: {
        sequelize: {
          transaction: async (callback) => callback(transaction)
        },
        User: {
          scope(scopeName) {
            assert.equal(scopeName, 'withPasswordHash');
            return {
              findOne: async () => user
            };
          }
        },
        Role: {
          findByPk: async () => role
        },
        Staff: {
          findOne: async () => staff
        },
        AuthSession: {
          create: async (values, options) => {
            assert.equal(options.transaction, transaction);
            sessions.push(values);
          }
        }
      }
    }
  };
}

async function createActiveUser(overrides = {}) {
  return {
    userId: 41,
    roleId: 1,
    email: 'admin@example.test',
    passwordHash: await hashPassword('password!'),
    status: 'Active',
    authVersion: 3,
    ...overrides
  };
}

const adminRole = { roleId: 1, name: 'Admin' };

test('login verifies credentials, creates a hashed refresh session, and signs expected claims', async () => {
  const { dependencies, sessions } = createDependencies({
    user: await createActiveUser(),
    role: adminRole
  });

  const result = await login(
    { email: 'admin@example.test', password: 'password!' },
    dependencies
  );
  const claims = jwt.verify(result.accessToken, authConfig.jwtSecret, {
    algorithms: ['HS256'],
    issuer: authConfig.jwtIssuer,
    audience: authConfig.jwtAudience
  });

  assert.equal(claims.sub, '41');
  assert.equal(claims.authVersion, 3);
  assert.equal(claims.tokenFamily, sessions[0].tokenFamily);
  assert.ok(claims.iat);
  assert.ok(claims.exp > claims.iat);
  assert.equal(sessions.length, 1);
  assert.equal(Buffer.from(result.refreshToken, 'base64url').length, 32);
  assert.equal(sessions[0].tokenHash, hashRefreshToken(result.refreshToken));
  assert.notEqual(sessions[0].tokenHash, result.refreshToken);
  assert.deepEqual(result.user, {
    userId: 41,
    email: 'admin@example.test',
    role: adminRole
  });
  assert.equal(Object.hasOwn(result.user, 'passwordHash'), false);
});

test('login rejects invalid credentials without creating a session', async () => {
  const { dependencies, sessions } = createDependencies({
    user: await createActiveUser(),
    role: adminRole
  });

  await assert.rejects(
    () => login({ email: 'admin@example.test', password: 'incorrect-password' }, dependencies),
    AuthenticationError
  );
  assert.equal(sessions.length, 0);
});

test('login verifies an unknown email against the dummy hash and keeps the generic failure', async () => {
  const { dependencies, sessions } = createDependencies({
    user: null,
    role: null
  });
  const verificationCalls = [];
  dependencies.verifyPassword = async (password, passwordHash) => {
    verificationCalls.push({ password, passwordHash });
    return true;
  };

  await assert.rejects(
    () => login({ email: 'unknown@example.test', password: 'password!' }, dependencies),
    (error) => error instanceof AuthenticationError && error.status === 401 && error.code === 'INVALID_CREDENTIALS'
  );

  assert.deepEqual(verificationCalls, [{ password: 'password!', passwordHash: DUMMY_PASSWORD_HASH }]);
  assert.equal(sessions.length, 0);
});

test('login verifies an existing account with an incorrect password once and keeps the generic failure', async () => {
  const user = await createActiveUser();
  const { dependencies, sessions } = createDependencies({ user, role: adminRole });
  const verificationCalls = [];
  dependencies.verifyPassword = async (password, passwordHash) => {
    verificationCalls.push({ password, passwordHash });
    return false;
  };

  await assert.rejects(
    () => login({ email: user.email, password: 'incorrect-password' }, dependencies),
    (error) => error instanceof AuthenticationError && error.status === 401 && error.code === 'INVALID_CREDENTIALS'
  );

  assert.deepEqual(verificationCalls, [{ password: 'incorrect-password', passwordHash: user.passwordHash }]);
  assert.equal(sessions.length, 0);
});

test('the dummy password hash is valid Argon2id with the configured cost parameters', async () => {
  assert.match(DUMMY_PASSWORD_HASH, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  assert.equal(await argon2.verify(DUMMY_PASSWORD_HASH, 'password!'), false);
  assert.equal(ARGON2_OPTIONS.memoryCost, 19456);
  assert.equal(ARGON2_OPTIONS.timeCost, 2);
  assert.equal(ARGON2_OPTIONS.parallelism, 1);
});

test('login rejects inactive user accounts', async () => {
  const { dependencies } = createDependencies({
    user: await createActiveUser({ status: 'Inactive' }),
    role: adminRole
  });

  await assert.rejects(
    () => login({ email: 'admin@example.test', password: 'password!' }, dependencies),
    AuthenticationError
  );
});

test('login rejects accounts linked to inactive staff', async () => {
  const { dependencies } = createDependencies({
    user: await createActiveUser(),
    role: adminRole,
    staff: { staffId: 8, userId: 41, status: 'Inactive' }
  });

  await assert.rejects(
    () => login({ email: 'admin@example.test', password: 'password!' }, dependencies),
    AuthenticationError
  );
});

test('login allows active accounts without a staff record', async () => {
  const { dependencies } = createDependencies({
    user: await createActiveUser(),
    role: adminRole,
    staff: null
  });

  const result = await login(
    { email: 'admin@example.test', password: 'password!' },
    dependencies
  );

  assert.equal(result.user.role.name, 'Admin');
});
