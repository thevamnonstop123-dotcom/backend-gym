'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  createLogoutAllHandler,
  createLogoutHandler
} = require('../../src/controllers/auth.controller');
const authenticate = require('../../src/middleware/auth/authenticate');

const cookieOptions = {
  httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth', maxAge: 604800000
};

function response(calls) {
  return {
    clearCookie(name, options) { calls.clearCookie = { name, options }; return this; },
    status(status) { calls.status = status; return this; },
    json(body) { calls.body = body; return this; }
  };
}

test('logout reads only the refresh cookie and clears it after idempotent success', async () => {
  let submittedToken;
  const handler = createLogoutHandler(async (token) => {
    submittedToken = token;
    return { cookieOptions };
  });
  const calls = {};
  await handler({ headers: { cookie: 'refresh_token=cookie-token' }, body: { token: 'ignored' } }, response(calls), (error) => { throw error; });
  assert.equal(submittedToken, 'cookie-token');
  assert.equal(calls.status, 200);
  assert.deepEqual(calls.body, { message: 'Logged out.' });
  assert.deepEqual(calls.clearCookie, {
    name: 'refresh_token',
    options: { httpOnly: true, secure: false, sameSite: 'lax', path: '/api/auth' }
  });
});

test('logout-all uses only the authenticated user identity and clears the cookie', async () => {
  let submittedUserId;
  const handler = createLogoutAllHandler(async (userId) => {
    submittedUserId = userId;
    return { cookieOptions };
  });
  const calls = {};
  await handler({ user: { userId: 41 }, body: { userId: 99 } }, response(calls), (error) => { throw error; });
  assert.equal(submittedUserId, 41);
  assert.equal(calls.status, 200);
  assert.deepEqual(calls.body, { message: 'Logged out from all sessions.' });
  assert.equal(calls.clearCookie.name, 'refresh_token');
});

test('logout-all authentication rejects a request without credentials before the handler', async () => {
  let nextError;
  await authenticate({ headers: {} }, {}, (error) => { nextError = error; });
  assert.equal(nextError.status, 401);
  assert.equal(nextError.code, 'AUTHENTICATION_REQUIRED');
});
