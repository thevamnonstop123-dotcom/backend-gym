'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  RefreshAuthenticationError
} = require('../../src/services/auth.service');
const {
  createRefreshHandler,
  getRefreshTokenFromCookie
} = require('../../src/controllers/auth.controller');

const cookieOptions = {
  httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth', maxAge: 604800000
};

test('refresh controller reads only the refresh cookie and replaces it safely', async () => {
  let receivedToken;
  const handler = createRefreshHandler(async (token) => {
    receivedToken = token;
    return {
      accessToken: 'access-token', refreshToken: 'new-refresh-token', cookieOptions,
      user: { userId: 41, email: 'admin@example.test', role: { roleId: 1, name: 'Admin' } }
    };
  });
  const calls = {};
  const response = {
    cookie(name, value, options) { calls.cookie = { name, value, options }; return this; },
    status(status) { calls.status = status; return this; },
    json(body) { calls.body = body; return this; }
  };
  await handler({ headers: { cookie: 'other=value; refresh_token=token-from-cookie' }, body: { refreshToken: 'ignored' } }, response, (error) => { throw error; });
  assert.equal(receivedToken, 'token-from-cookie');
  assert.equal(calls.status, 200);
  assert.deepEqual(calls.cookie, { name: 'refresh_token', value: 'new-refresh-token', options: cookieOptions });
  assert.equal(JSON.stringify(calls.body).includes('new-refresh-token'), false);
  assert.equal(JSON.stringify(calls.body).includes('tokenHash'), false);
});

test('refresh controller clears an invalid refresh cookie with matching scope', async () => {
  const handler = createRefreshHandler(async () => { throw new RefreshAuthenticationError(cookieOptions); });
  const calls = {};
  const response = {
    clearCookie(name, options) { calls.clearCookie = { name, options }; return this; }
  };
  let nextError;
  await handler({ headers: {} }, response, (error) => { nextError = error; });
  assert.ok(nextError instanceof RefreshAuthenticationError);
  assert.deepEqual(calls.clearCookie, {
    name: 'refresh_token',
    options: { httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth' }
  });
});

test('refresh cookie extraction accepts only the named cookie', () => {
  assert.equal(getRefreshTokenFromCookie('session=x; refresh_token=abc; other=y'), 'abc');
  assert.equal(getRefreshTokenFromCookie('refresh_token='), '');
  assert.equal(getRefreshTokenFromCookie(undefined), null);
  assert.equal(getRefreshTokenFromCookie('not_refresh_token=abc'), null);
});
