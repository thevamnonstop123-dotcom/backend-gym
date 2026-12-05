'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  AuthenticationUnavailableError,
  RefreshAuthenticationError,
  refresh
} = require('../../src/services/auth.service');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';
const oldToken = 'a'.repeat(43);
const newToken = 'b'.repeat(43);
const authConfig = Object.freeze({
  jwtSecret: 'test-signing-secret-that-is-longer-than-32-bytes',
  jwtIssuer: 'otm-gym-test',
  jwtAudience: 'otm-gym-test-client',
  accessTokenLifetime: '15m',
  refreshTokenLifetimeSeconds: 604800,
  refreshCookie: Object.freeze({
    httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth', maxAge: 604800000
  })
});

function activeUser(overrides = {}) {
  return {
    userId: 41, roleId: 1, email: 'admin@example.test', status: 'Active', authVersion: 3,
    ...overrides
  };
}

function activeSession(overrides = {}) {
  const session = {
    sessionId: 10,
    userId: 41,
    tokenFamily,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    replacedBySessionId: null,
    async update(values, options) {
      Object.assign(session, values);
      session.updateOptions = options;
    },
    ...overrides
  };
  return session;
}

function createDependencies({
  session = activeSession(),
  user = activeUser(),
  role = { roleId: 1, name: 'Admin' },
  staff = null,
  createError,
  transaction
} = {}) {
  const calls = { updates: [], creates: [], lockOrder: [] };
  const transactionObject = { LOCK: { UPDATE: 'UPDATE' } };
  const defaultTransaction = async (callback) => callback(transactionObject);
  const token = {
    isRefreshToken: (value) => value === oldToken,
    hashRefreshToken: (value) => value === oldToken ? 'old-hash' : 'new-hash',
    generateRefreshToken: () => newToken,
    createAccessToken: ({ userId, authVersion, tokenFamily: family }) => `access-${userId}-${authVersion}-${family}`
  };
  return {
    calls,
    session,
    dependencies: {
      authConfig,
      token,
      models: {
        sequelize: { transaction: transaction || defaultTransaction },
        User: {
          async findByPk(userId, options) {
            calls.lockOrder.push('user');
            calls.userLookup = { userId, options };
            return user;
          }
        },
        Role: {
          async findByPk(roleId, options) {
            calls.lockOrder.push('role');
            calls.roleLookup = { roleId, options };
            return role;
          }
        },
        Staff: {
          async findOne(options) {
            calls.lockOrder.push('staff');
            calls.staffLookup = options;
            return staff;
          }
        },
        AuthSession: {
          async findOne(options) {
            calls.preflightSessionLookup = options;
            return session ? { userId: session.userId } : null;
          },
          scope(scopeName) {
            assert.equal(scopeName, 'withTokenHash');
            return {
              async findOne(options) {
                calls.lockOrder.push('session');
                calls.sessionLookup = options;
                return session;
              }
            };
          },
          async create(values, options) {
            calls.creates.push({ values, options });
            if (createError) throw createError;
            return { sessionId: 11 };
          },
          async update(values, options) {
            calls.updates.push({ values, options });
            return [1];
          }
        }
      }
    }
  };
}

test('refresh rotates an eligible cookie token and preserves its family', async () => {
  const { dependencies, calls, session } = createDependencies();
  const result = await refresh(oldToken, dependencies);

  assert.equal(result.refreshToken, newToken);
  assert.equal(result.accessToken, `access-41-3-${tokenFamily}`);
  assert.deepEqual(result.user, {
    userId: 41, email: 'admin@example.test', role: { roleId: 1, name: 'Admin' }
  });
  assert.deepEqual(calls.creates[0].values, {
    userId: 41, tokenHash: 'new-hash', tokenFamily,
    expiresAt: calls.creates[0].values.expiresAt
  });
  assert.ok(calls.creates[0].values.expiresAt > new Date());
  assert.ok(session.revokedAt instanceof Date);
  assert.equal(session.replacedBySessionId, 11);
  assert.equal(calls.sessionLookup.lock, 'UPDATE');
  assert.equal(calls.userLookup.options.lock, 'UPDATE');
  assert.equal(calls.roleLookup.options.lock, 'UPDATE');
  assert.equal(calls.staffLookup.lock, 'UPDATE');
  assert.deepEqual(calls.lockOrder, ['user', 'role', 'staff', 'session']);
  assert.equal(calls.preflightSessionLookup.transaction, undefined);
});

test('refresh rejects missing, malformed, unknown, and expired tokens', async () => {
  const invalid = createDependencies();
  for (const value of [null, '', 'not-a-refresh-token']) {
    await assert.rejects(() => refresh(value, invalid.dependencies), RefreshAuthenticationError);
  }

  const unknown = createDependencies({ session: null });
  await assert.rejects(() => refresh(oldToken, unknown.dependencies), RefreshAuthenticationError);

  const expired = createDependencies({ session: activeSession({ expiresAt: new Date(Date.now() - 1) }) });
  await assert.rejects(() => refresh(oldToken, expired.dependencies), RefreshAuthenticationError);
});

test('refresh rejects revoked tokens and accounts that are no longer eligible', async () => {
  const revoked = createDependencies({ session: activeSession({ revokedAt: new Date() }) });
  await assert.rejects(() => refresh(oldToken, revoked.dependencies), RefreshAuthenticationError);

  for (const options of [
    { user: activeUser({ status: 'Inactive' }) },
    { staff: { staffId: 1, userId: 41, status: 'Inactive' } }
  ]) {
    const ineligible = createDependencies(options);
    await assert.rejects(() => refresh(oldToken, ineligible.dependencies), RefreshAuthenticationError);
  }
});

test('rotated-token reuse revokes only active sessions in its family before returning 401', async () => {
  const oldSession = activeSession({ revokedAt: new Date(), replacedBySessionId: 11 });
  const state = { committed: false, rolledBack: false };
  const transaction = async (callback) => {
    try {
      const result = await callback({ LOCK: { UPDATE: 'UPDATE' } });
      state.committed = true;
      return result;
    } catch (error) {
      state.rolledBack = true;
      throw error;
    }
  };
  const { dependencies, calls } = createDependencies({ session: oldSession, transaction });
  await assert.rejects(() => refresh(oldToken, dependencies), RefreshAuthenticationError);

  assert.deepEqual(state, { committed: true, rolledBack: false });
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].values.revokedAt instanceof Date, true);
  assert.deepEqual(calls.updates[0].options.where, {
    userId: 41, tokenFamily, revokedAt: null
  });
  assert.equal(calls.creates.length, 0);
});

test('rotation failures roll back the transaction and return a generic server error', async () => {
  const state = { committed: false, rolledBack: false };
  const transaction = async (callback) => {
    try {
      const result = await callback({ LOCK: { UPDATE: 'UPDATE' } });
      state.committed = true;
      return result;
    } catch (error) {
      state.rolledBack = true;
      throw error;
    }
  };
  const broken = createDependencies({ createError: new Error('insert failed'), transaction });
  await assert.rejects(() => refresh(oldToken, broken.dependencies), AuthenticationUnavailableError);
  assert.deepEqual(state, { committed: false, rolledBack: true });
  assert.equal(broken.session.revokedAt, null);
});
