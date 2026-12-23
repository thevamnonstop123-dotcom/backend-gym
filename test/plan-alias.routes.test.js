'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_NAME: 'route_dev', TEST_DB_NAME: 'route_test', DB_USER: 'route_user', DB_PASSWORD: '' });
const app = require('../src/app');
test('Baka plan alias is mounted and requires authentication', async t => {
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const status = await new Promise((resolve, reject) => { const req = http.get({ host: '127.0.0.1', port: server.address().port, path: '/api/plans' }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); }); req.on('error', reject); });
  assert.equal(status, 401);
});
