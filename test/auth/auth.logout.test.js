'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  SessionRevocationUnavailableError,
  logout,
  logoutAll
} = require('../../src/services/auth.service');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';
const refreshToken = 'a'.repeat(43);
const authConfig = Object.freeze({
  refreshCookie: Object.freeze({
    httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth', maxAge: 604800000
  })
});

function createUser(overrides = {}) {
  const user = { userId: 41, authVersion: 3, ...overrides };
  user.update = async (values, options) => {
    Object.assign(user, values);
    user.updateOptions = options;
  };
  return user;
}

function createSession(overrides = {}) {
  return { userId: 41, tokenFamily, revokedAt: null, ...overrides };
}

function createDependencies({
  user = createUser(),
  session = createSession(),
  updateError,
  transaction
} = {}) {
  const calls = { updates: [], lockOrder: [] };
  const defaultTransaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });
  return {
    calls,
    user,
    dependencies: {
      authConfig,
      token: {
        isRefreshToken: (value) => value === refreshToken,
        hashRefreshToken: () => 'token-hash'
      },
      models: {
        sequelize: { transaction: transaction || defaultTransaction },
        User: {
          async findByPk(userId, options) {
            calls.lockOrder.push('user');
            calls.userLookup = { userId, options };
            return user;
          }
        },
        AuthSession: {
          async findOne(options) {
            calls.preflightLookup = options;
            return session ? { userId: session.userId, tokenFamily: session.tokenFamily } : null;
          },
          scope(scopeName) {
            assert.equal(scopeName, 'withTokenHash');
            return {
              async findOne(options) {
                calls.lockOrder.push('session');
                calls.lockedSessionLookup = options;
                return session;
              }
            };
          },
          async update(values, options) {
            calls.lockOrder.push('sessions');
            calls.updates.push({ values, options });
            if (updateError) throw updateError;
            return [1];
          }
        }
      }
    }
  };
}

test('normal logout revokes only the submitted token family and clears no unrelated family', async () => {
  const { dependencies, calls } = createDependencies();
  const result = await logout(refreshToken, dependencies);

  assert.deepEqual(result, { cookieOptions: authConfig.refreshCookie });
  assert.deepEqual(calls.lockOrder, ['user', 'session', 'sessions']);
  assert.equal(calls.preflightLookup.transaction, undefined);
  assert.equal(calls.userLookup.options.lock, 'UPDATE');
  assert.equal(calls.lockedSessionLookup.lock, 'UPDATE');
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].options.where, {
    userId: 41, tokenFamily, revokedAt: null
  });
});

test('normal logout is idempotent for missing, unknown, and already revoked tokens', async () => {
  const invalid = createDependencies();
  for (const token of [null, '', 'invalid']) {
    const result = await logout(token, invalid.dependencies);
    assert.deepEqual(result, { cookieOptions: authConfig.refreshCookie });
  }

  const unknown = createDependencies({ session: null });
  await logout(refreshToken, unknown.dependencies);
  assert.equal(unknown.calls.updates.length, 0);

  const revoked = createDependencies({ session: createSession({ revokedAt: new Date() }) });
  await logout(refreshToken, revoked.dependencies);
  assert.equal(revoked.calls.updates.length, 1);
});

test('normal logout reports database failures without reporting a false success', async () => {
  const state = { committed: false, rolledBack: false };
  const transaction = async (callback) => {
    try {
      const value = await callback({ LOCK: { UPDATE: 'UPDATE' } });
      state.committed = true;
      return value;
    } catch (error) {
      state.rolledBack = true;
      throw error;
    }
  };
  const broken = createDependencies({ updateError: new Error('database failure'), transaction });
  await assert.rejects(() => logout(refreshToken, broken.dependencies), SessionRevocationUnavailableError);
  assert.deepEqual(state, { committed: false, rolledBack: true });
});

test('logout-all revokes every current-user session and increments authVersion atomically', async () => {
  const { dependencies, calls, user } = createDependencies();
  const result = await logoutAll(41, dependencies);

  assert.deepEqual(result, { cookieOptions: authConfig.refreshCookie });
  assert.deepEqual(calls.lockOrder, ['user', 'sessions']);
  assert.deepEqual(calls.updates[0].options.where, { userId: 41, revokedAt: null });
  assert.equal(user.authVersion, 4);
  assert.equal(user.updateOptions.transaction, calls.userLookup.options.transaction);
});

test('logout-all does not target another user and rolls back when persistence fails', async () => {
  const state = { committed: false, rolledBack: false };
  const transaction = async (callback) => {
    try {
      const value = await callback({ LOCK: { UPDATE: 'UPDATE' } });
      state.committed = true;
      return value;
    } catch (error) {
      state.rolledBack = true;
      throw error;
    }
  };
  const broken = createDependencies({ updateError: new Error('database failure'), transaction });
  await assert.rejects(() => logoutAll(41, broken.dependencies), SessionRevocationUnavailableError);
  assert.deepEqual(state, { committed: false, rolledBack: true });
  assert.equal(broken.user.authVersion, 3);
});
