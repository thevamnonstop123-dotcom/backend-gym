'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createLoginHandler } = require('../../src/controllers/auth.controller');

test('login controller returns only safe fields and sets a scoped refresh cookie', async () => {
  const result = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    cookieOptions: {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 604800000
    },
    user: {
      userId: 41,
      email: 'admin@example.test',
      role: { roleId: 1, name: 'Admin' }
    }
  };
  const handler = createLoginHandler(async () => result);
  const calls = {};
  const response = {
    cookie(name, value, options) {
      calls.cookie = { name, value, options };
      return this;
    },
    status(status) {
      calls.status = status;
      return this;
    },
    json(body) {
      calls.body = body;
      return this;
    }
  };

  await handler({ validated: { body: {} } }, response, (error) => {
    throw error;
  });

  assert.equal(calls.status, 200);
  assert.deepEqual(calls.cookie, {
    name: 'refresh_token',
    value: 'refresh-token',
    options: result.cookieOptions
  });
  assert.deepEqual(calls.body, {
    data: {
      accessToken: 'access-token',
      user: result.user
    }
  });
  assert.equal(JSON.stringify(calls.body).includes('refresh-token'), false);
  assert.equal(JSON.stringify(calls.body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(calls.body).includes('tokenHash'), false);
});
