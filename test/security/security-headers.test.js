'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const { createSecurityHeaders, preventSensitiveCaching } = require('../../src/middleware/security-headers');

function listen(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

function request(server, path) {
  return new Promise((resolve, reject) => {
    const request_ = http.request({ host: '127.0.0.1', port: server.address().port, path }, (response) => {
      response.resume();
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers }));
    });
    request_.on('error', reject);
    request_.end();
  });
}

function assertCommonHeaders(headers) {
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['x-frame-options'], 'SAMEORIGIN');
  assert.equal(headers['referrer-policy'], 'no-referrer');
  assert.match(headers['content-security-policy'], /default-src 'none'/);
  assert.equal(headers['cross-origin-resource-policy'], 'cross-origin');
  assert.equal(headers['x-powered-by'], undefined);
}

test('security headers cover API success, error, and preflight-style responses without development HSTS', async () => {
  const app = express();
  app.disable('x-powered-by');
  app.use(createSecurityHeaders({ environment: 'development' }));
  app.use(preventSensitiveCaching);
  app.get('/api/health', (_req, res) => res.status(200).json({ ok: true }));
  app.get('/api/auth/me', (_req, res) => res.status(401).json({ error: 'authentication required' }));
  app.get('/api/error', (_req, _res, next) => next(new Error('unexpected')));
  app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
  const server = await listen(app);
  try {
    const health = await request(server, '/api/health');
    const authenticationError = await request(server, '/api/auth/me');
    const unexpectedError = await request(server, '/api/error');
    for (const response of [health, authenticationError, unexpectedError]) {
      assertCommonHeaders(response.headers);
      assert.equal(response.headers['strict-transport-security'], undefined);
      assert.doesNotMatch(response.headers['content-security-policy'], /upgrade-insecure-requests/);
    }
    assert.equal(health.headers['cache-control'], undefined);
    assert.equal(authenticationError.headers['cache-control'], 'no-store');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('production security headers enable HSTS without preload or subdomains', async () => {
  const app = express();
  app.use(createSecurityHeaders({ environment: 'production' }));
  app.get('/', (_req, res) => res.status(200).end());
  const server = await listen(app);
  try {
    const response = await request(server, '/');
    assertCommonHeaders(response.headers);
    assert.match(response.headers['strict-transport-security'], /max-age=15552000/);
    assert.doesNotMatch(response.headers['strict-transport-security'], /includeSubDomains|preload/);
    assert.match(response.headers['content-security-policy'], /upgrade-insecure-requests/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
