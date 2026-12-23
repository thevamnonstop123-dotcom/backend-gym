'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const service = require('../src/services/dashboard.service');
const db = require('../src/models');

test('accountant receives unavailable finance and no operational sections', async () => {
  const result = await service.getDashboard({ userId: 1, role: { name: 'Accountant' } }, new Date('2026-12-31T18:00:00Z'));
  assert.deepEqual(Object.keys(result).sort(), ['asOf', 'finance', 'timeZone']);
  assert.equal(result.finance.status, 'unavailable');
  assert.equal(result.finance.total, null);
  assert.equal(result.finance.monthly, null);
});

test('unlinked trainer cannot receive global data', async (t) => {
  const oldFind = db.Trainer.findOne;
  const oldQuery = db.sequelize.query;
  t.after(() => { db.Trainer.findOne = oldFind; db.sequelize.query = oldQuery; });
  db.Trainer.findOne = async () => null;
  db.sequelize.query = async () => { throw new Error('global query must not execute'); };
  const result = await service.getDashboard({ userId: 7, role: { name: 'Trainer' } }, new Date('2026-12-31T18:00:00Z'));
  assert.deepEqual(result.classes, { activeBookings: 0, popular: [], otherBookings: 0 });
  assert.equal(result.members, undefined);
  assert.equal(result.finance, undefined);
});

test('trainer booking query is scoped to the authenticated trainer and returns bounded popularity', async (t) => {
  const oldFind = db.Trainer.findOne;
  const oldQuery = db.sequelize.query;
  t.after(() => { db.Trainer.findOne = oldFind; db.sequelize.query = oldQuery; });
  db.Trainer.findOne = async options => {
    assert.equal(options.include[0].where.userId, 7);
    return { trainerId: 22 };
  };
  db.sequelize.query = async (sql, options) => {
    assert.match(sql, /c\.trainer_id = :trainerId/);
    assert.equal(options.replacements.trainerId, 22);
    return [{ class_id: 9, name: 'Yoga', bookings: 3, total_bookings: 5 }];
  };
  const result = await service.getDashboard({ userId: 7, role: { name: 'Trainer' } }, new Date('2026-12-31T18:00:00Z'));
  assert.deepEqual(result.classes, { activeBookings: 5, popular: [{ classId: '9', name: 'Yoga', bookings: 3 }], otherBookings: 2 });
  assert.equal(result.classes.scheduled, undefined);
});

test('receptionist receives genuine zero aggregates without finance', async (t) => {
  const original = db.sequelize.query;
  t.after(() => { db.sequelize.query = original; });
  db.sequelize.query = async sql => {
    if (sql.includes('AS registered')) return [{ registered: 0 }];
    if (sql.includes('AS total') && !sql.includes('total_bookings')) return [{ total: 0 }];
    if (sql.includes('AS scheduled')) return [{ scheduled: 0 }];
    return [];
  };
  const result = await service.getDashboard({ userId: 1, role: { name: 'Receptionist' } }, new Date('2026-12-31T18:00:00Z'));
  assert.deepEqual(result.members, { active: 0, registered: 0 });
  assert.equal(result.attendance.currentlyCheckedIn, 0);
  assert.equal(result.subscriptions.expiringMembers, 0);
  assert.deepEqual(result.classes, { scheduled: 0, activeBookings: 0, popular: [], otherBookings: 0 });
  assert.equal(result.finance, undefined);
});

test('Yangon window crosses the year and follow-up rows are capped at ten', async (t) => {
  const original = db.sequelize.query;
  t.after(() => { db.sequelize.query = original; });
  db.sequelize.query = async (sql, { replacements }) => {
    if (sql.includes('LIMIT 11')) {
      assert.equal(replacements.start.toISOString(), '2026-12-31T17:30:00.000Z');
      assert.equal(replacements.end.toISOString(), '2027-01-08T17:30:00.000Z');
      return Array.from({ length: 11 }, (_, index) => ({ subscriptionId: index + 1, memberId: index + 1 }));
    }
    if (sql.includes('AS registered')) return [{ registered: 11 }];
    if (sql.includes('AS total') && !sql.includes('total_bookings')) return [{ total: 11 }];
    if (sql.includes('AS scheduled')) return [{ scheduled: 0 }];
    return [];
  };
  const result = await service.getDashboard({ userId: 1, role: { name: 'Admin' } }, new Date('2026-12-31T18:00:00Z'));
  assert.equal(result.subscriptions.followUps.length, 10);
  assert.equal(result.subscriptions.hasMore, true);
  assert.equal(result.finance.status, 'unavailable');
});
