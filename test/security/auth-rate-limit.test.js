'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const express = require('express');
const { createAuthRouter } = require('../../src/routes/auth.routes');
const {
  createLoginRateLimiter,
  createRefreshRateLimiter
} = require('../../src/middleware/auth/auth-rate-limit');
const {
  createLoginHandler,
  createLogoutHandler,
  createRefreshHandler
} = require('../../src/controllers/auth.controller');
const {
  AuthenticationError,
  RefreshAuthenticationError
} = require('../../src/services/auth.service');
const errorHandler = require('../../src/middleware/error/error-handler');

const cookieOptions = Object.freeze({
  httpOnly: true,
  secure: false,
  sameSite: 'lax',
  path: '/api/auth'
});

function request(server, path, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request_ = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      method: 'POST',
      path,
      headers: {
        'x-csrf-protection': '1',
        ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, (response) => {
      let responseBody = '';
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: JSON.parse(responseBody)
      }));
    });
    request_.on('error', reject);
    request_.end(payload);
  });
}

function listen(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

async function close(server) {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

function createRateLimitTestApp({
  loginLimit = 2,
  refreshLimit = 2,
  windowMs = 60_000,
  limiterOptions = {}
} = {}) {
  const calls = { login: 0, refresh: 0, logout: 0, logoutAll: 0, unrelated: 0 };
  const app = express();
  app.set('trust proxy', false);
  app.use(express.json());
  app.use('/api/auth', createAuthRouter({
    loginLimiter: createLoginRateLimiter({ ...limiterOptions, limit: loginLimit, windowMs }),
    refreshLimiter: createRefreshRateLimiter({ ...limiterOptions, limit: refreshLimit, windowMs }),
    loginHandler: createLoginHandler(async () => {
      calls.login += 1;
      throw new AuthenticationError();
    }),
    refreshHandler: createRefreshHandler(async () => {
      calls.refresh += 1;
      throw new RefreshAuthenticationError(cookieOptions);
    }),
    logoutHandler: createLogoutHandler(async () => {
      calls.logout += 1;
      return { cookieOptions };
    }),
    logoutAllHandler: async (_req, res) => {
      calls.logoutAll += 1;
      res.status(200).json({ message: 'Logged out from all sessions.' });
    },
    authenticateMiddleware(req, _res, next) {
      req.user = { userId: 41 };
      next();
    }
  }));
  app.post('/api/unrelated', (_req, res) => {
    calls.unrelated += 1;
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);
  return { app, calls };
}

const validLogin = { email: 'staff@example.test', password: 'password8' };

test('login limiting returns standard headers and blocks authentication work after the configured limit', async () => {
  const { app, calls } = createRateLimitTestApp();
  const server = await listen(app);
  try {
    assert.equal((await request(server, '/api/auth/login', { body: validLogin })).status, 401);
    assert.equal((await request(server, '/api/auth/login', { body: validLogin })).status, 401);
    const blocked = await request(server, '/api/auth/login', { body: validLogin });

    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'AUTH_RATE_LIMITED');
    assert.ok(blocked.headers.ratelimit);
    assert.ok(blocked.headers['retry-after']);
    assert.equal(calls.login, 2);
  } finally {
    await close(server);
  }
});

test('login and refresh use independent counters', async () => {
  const { app, calls } = createRateLimitTestApp();
  const server = await listen(app);
  try {
    await request(server, '/api/auth/login', { body: validLogin });
    await request(server, '/api/auth/login', { body: validLogin });
    assert.equal((await request(server, '/api/auth/login', { body: validLogin })).status, 429);

    const refreshHeaders = { cookie: 'refresh_token=invalid' };
    assert.equal((await request(server, '/api/auth/refresh', { headers: refreshHeaders })).status, 401);
    assert.equal((await request(server, '/api/auth/refresh', { headers: refreshHeaders })).status, 401);
    assert.equal((await request(server, '/api/auth/refresh', { headers: refreshHeaders })).status, 429);
    assert.deepEqual(calls, { login: 2, refresh: 2, logout: 0, logoutAll: 0, unrelated: 0 });
  } finally {
    await close(server);
  }
});

test('existing and unknown accounts receive the same login limit behavior', async () => {
  const existing = createRateLimitTestApp();
  const unknown = createRateLimitTestApp();
  const existingServer = await listen(existing.app);
  const unknownServer = await listen(unknown.app);
  try {
    for (const [server, email] of [
      [existingServer, 'existing@example.test'],
      [unknownServer, 'unknown@example.test']
    ]) {
      assert.equal((await request(server, '/api/auth/login', { body: { ...validLogin, email } })).status, 401);
      assert.equal((await request(server, '/api/auth/login', { body: { ...validLogin, email } })).status, 401);
      assert.equal((await request(server, '/api/auth/login', { body: { ...validLogin, email } })).status, 429);
    }
    assert.equal(existing.calls.login, 2);
    assert.equal(unknown.calls.login, 2);
  } finally {
    await Promise.all([close(existingServer), close(unknownServer)]);
  }
});

test('default untrusted-proxy handling ignores spoofed forwarding headers', async () => {
  const { app, calls } = createRateLimitTestApp({
    limiterOptions: { validate: { xForwardedForHeader: false } }
  });
  const server = await listen(app);
  try {
    for (const forwardedFor of ['198.51.100.1', '198.51.100.2']) {
      assert.equal((await request(server, '/api/auth/login', {
        body: validLogin,
        headers: { 'x-forwarded-for': forwardedFor }
      })).status, 401);
    }
    assert.equal((await request(server, '/api/auth/login', {
      body: validLogin,
      headers: { 'x-forwarded-for': '198.51.100.3' }
    })).status, 429);
    assert.equal(calls.login, 2);
  } finally {
    await close(server);
  }
});

test('a limiter window expires deterministically and separate apps do not share state', async () => {
  const originalNow = Date.now;
  let now = 1_000_000;
  Date.now = () => now;
  const first = createRateLimitTestApp({ loginLimit: 1, windowMs: 1_000 });
  const second = createRateLimitTestApp({ loginLimit: 1, windowMs: 1_000 });
  const firstServer = await listen(first.app);
  const secondServer = await listen(second.app);
  try {
    assert.equal((await request(firstServer, '/api/auth/login', { body: validLogin })).status, 401);
    assert.equal((await request(firstServer, '/api/auth/login', { body: validLogin })).status, 429);
    assert.equal((await request(secondServer, '/api/auth/login', { body: validLogin })).status, 401);

    now += 1_001;
    assert.equal((await request(firstServer, '/api/auth/login', { body: validLogin })).status, 401);
    assert.equal(first.calls.login, 2);
    assert.equal(second.calls.login, 1);
  } finally {
    Date.now = originalNow;
    await Promise.all([close(firstServer), close(secondServer)]);
  }
});

test('logout, logout-all, and unrelated endpoints remain unaffected by authentication rate limits', async () => {
  const { app, calls } = createRateLimitTestApp({ loginLimit: 1, refreshLimit: 1 });
  const server = await listen(app);
  try {
    for (let index = 0; index < 4; index += 1) {
      assert.equal((await request(server, '/api/auth/logout')).status, 200);
      assert.equal((await request(server, '/api/auth/logout-all')).status, 200);
      assert.equal((await request(server, '/api/unrelated')).status, 200);
    }
    assert.equal(calls.logout, 4);
    assert.equal(calls.logoutAll, 4);
    assert.equal(calls.unrelated, 4);
  } finally {
    await close(server);
  }
});
