'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const express = require('express');
const { createCorsOptions } = require('../../src/config/cors');
const { parseAllowedOrigins } = require('../../src/config/env');
const { createAuthCsrfProtection } = require('../../src/middleware/auth/auth-csrf');
const { createSecurityHeaders, preventSensitiveCaching } = require('../../src/middleware/security-headers');
const { createAuthRouter } = require('../../src/routes/auth.routes');
const { createLoginRateLimiter, createRefreshRateLimiter } = require('../../src/middleware/auth/auth-rate-limit');
const errorHandler = require('../../src/middleware/error/error-handler');

const trustedOrigin = 'http://localhost:5173';

function listen(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

function request(server, method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request_ = http.request({
      host: '127.0.0.1', port: server.address().port, method, path,
      headers: {
        ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, (response) => {
      let responseBody = '';
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => {
        let parsedBody = responseBody;
        try { parsedBody = responseBody ? JSON.parse(responseBody) : null; } catch { /* non-JSON framework response */ }
        resolve({ status: response.statusCode, headers: response.headers, body: parsedBody });
      });
    });
    request_.on('error', reject);
    request_.end(payload);
  });
}

function createTestApp({ loginLimit = 20 } = {}) {
  const calls = { login: 0, refresh: 0, logout: 0 };
  const app = express();
  app.set('trust proxy', false);
  app.use(createSecurityHeaders({ environment: 'development' }));
  app.use(require('cors')(createCorsOptions({ allowedOrigins: [trustedOrigin] })));
  app.use(express.json());
  app.use(preventSensitiveCaching);
  const csrfProtection = createAuthCsrfProtection({ allowedOrigins: [trustedOrigin] });
  app.use('/api/auth', createAuthRouter({
    loginLimiter: createLoginRateLimiter({ limit: loginLimit, windowMs: 60_000 }),
    refreshLimiter: createRefreshRateLimiter({ limit: 20, windowMs: 60_000 }),
    csrfProtection,
    loginHandler(_req, res) { calls.login += 1; res.status(200).json({ ok: true }); },
    refreshHandler(_req, res) { calls.refresh += 1; res.status(200).json({ ok: true }); },
    logoutHandler(_req, res) { calls.logout += 1; res.status(200).json({ ok: true }); },
    authenticateMiddleware(_req, _res, next) { next(); }
  }));
  app.use(errorHandler);
  return { app, calls };
}

test('CORS validates exact origins and production requires HTTPS', () => {
  assert.deepEqual(parseAllowedOrigins(trustedOrigin, 'development'), [trustedOrigin]);
  assert.throws(() => parseAllowedOrigins('http://localhost:5173/path', 'development'));
  assert.throws(() => parseAllowedOrigins('https://user@example.test', 'development'));
  assert.throws(() => parseAllowedOrigins('http://frontend.example.test', 'production'));
  assert.deepEqual(parseAllowedOrigins('https://frontend.example.test', 'production'), ['https://frontend.example.test']);
});

test('trusted origin receives exact credentialed CORS headers and preflight does not use login capacity', async () => {
  const { app, calls } = createTestApp({ loginLimit: 2 });
  const server = await listen(app);
  try {
    const preflight = await request(server, 'OPTIONS', '/api/auth/login', { headers: {
      origin: trustedOrigin, 'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type,x-csrf-protection'
    } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], trustedOrigin);
    assert.equal(preflight.headers['access-control-allow-credentials'], 'true');
    assert.match(preflight.headers['access-control-allow-headers'], /X-CSRF-Protection/i);
    assert.match(preflight.headers.vary, /Origin/);
    assert.equal(preflight.headers['x-content-type-options'], 'nosniff');
    for (let index = 0; index < 2; index += 1) {
      assert.equal((await request(server, 'POST', '/api/auth/login', { headers: { origin: trustedOrigin, 'x-csrf-protection': '1' }, body: { email: 'a@b.test', password: 'password8' } })).status, 200);
    }
    const limited = await request(server, 'POST', '/api/auth/login', { headers: { origin: trustedOrigin, 'x-csrf-protection': '1' }, body: { email: 'a@b.test', password: 'password8' } });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers['access-control-allow-origin'], trustedOrigin);
    assert.equal(calls.login, 2);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('authorization-header preflight is supported and untrusted or null origins receive no CORS grant', async () => {
  const { app } = createTestApp();
  const server = await listen(app);
  try {
    const allowed = await request(server, 'OPTIONS', '/api/auth/login', { headers: { origin: trustedOrigin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization' } });
    assert.equal(allowed.status, 204);
    assert.match(allowed.headers['access-control-allow-headers'], /Authorization/i);
    for (const origin of ['https://untrusted.example.test', 'null']) {
      const denied = await request(server, 'OPTIONS', '/api/auth/login', { headers: { origin, 'access-control-request-method': 'POST' } });
      assert.equal(denied.headers['access-control-allow-origin'], undefined);
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('CSRF protects login, refresh, and logout before handlers while preserving deliberate header-only clients', async () => {
  const { app, calls } = createTestApp();
  const server = await listen(app);
  try {
    for (const path of ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout']) {
      const denied = await request(server, 'POST', path, { headers: { origin: trustedOrigin }, body: path.endsWith('login') ? { email: 'a@b.test', password: 'password8' } : undefined });
      assert.equal(denied.status, 403);
      assert.equal(denied.body.error.code, 'CSRF_REJECTED');
    }
    const crossSite = await request(server, 'POST', '/api/auth/login', { headers: { origin: 'https://attacker.example.test', 'x-csrf-protection': '1', 'content-type': 'application/x-www-form-urlencoded' } });
    assert.equal(crossSite.status, 403);
    const cli = await request(server, 'POST', '/api/auth/refresh', { headers: { 'x-csrf-protection': '1' } });
    assert.equal(cli.status, 200);
    assert.deepEqual(calls, { login: 0, refresh: 1, logout: 0 });
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('CSRF accepts a trusted Referer and rejects untrusted or conflicting origin information', async () => {
  const { app, calls } = createTestApp();
  const server = await listen(app);
  try {
    const headers = { 'x-csrf-protection': '1' };
    assert.equal((await request(server, 'POST', '/api/auth/logout', { headers: { ...headers, referer: `${trustedOrigin}/app` } })).status, 200);
    assert.equal((await request(server, 'POST', '/api/auth/logout', { headers: { ...headers, referer: 'https://attacker.example.test/app' } })).status, 403);
    assert.equal((await request(server, 'POST', '/api/auth/logout', { headers: { ...headers, origin: trustedOrigin, referer: 'https://attacker.example.test/app' } })).status, 403);
    assert.equal(calls.logout, 1);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
