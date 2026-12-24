'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '' });
test('application mounts imported routers at their existing prefixes', () => {
 const app = require('../src/app');
 for (const [prefix, filename] of [['/api/payments','payment'], ['/api/members','memberLifecycle'], ['/api/subscriptions','subscription'], ['/api/daily-passes','dailyPass'], ['/api/receipts','receipt'], ['/api/class-schedules','class-schedule'], ['/api/class-bookings','class-booking'], ['/api/class-attendance','class-attendance'], ['/api/gym-attendance','gym-attendance'], ['/api/staff-attendance','staff-attendance']]) {
  const router = require(`../src/routes/${filename}.routes`);
  assert.ok(app.router.stack.some(layer => layer.handle === router && layer.matchers.some(match => match(prefix))), `${prefix} ${filename}`);
 }
});
