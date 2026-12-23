'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const models = require('../src/models');
const service = require('../src/services/staff-attendance.service');

test('staff attendance validates filters and pagination', async () => {
  for (const filters of [
    { staffId: '0' }, { date: '2026-02-30' }, { dateFrom: '2026-03-02', dateTo: '2026-03-01' },
    { date: '2026-03-01', dateFrom: '2026-03-01' }, { search: ' '.repeat(2) },
    { page: 0 }, { page: Number.MAX_SAFE_INTEGER }, { limit: 101 }
  ]) {
    await assert.rejects(service.listAttendances(filters),
      (error) => error.code === 'VALIDATION_ERROR' && error.status === 400);
  }
});

test('staff attendance applies date, search, pagination, and safe field allowlists', async (t) => {
  const original = models.StaffWorkAttendance.findAndCountAll;
  t.after(() => { models.StaffWorkAttendance.findAndCountAll = original; });
  let options;
  models.StaffWorkAttendance.findAndCountAll = async (value) => {
    options = value;
    return { rows: [], count: 0 };
  };

  const result = await service.listAttendances({
    dateFrom: '2026-04-01', dateTo: '2026-04-30', search: ' May ', page: '2', limit: '5'
  });
  assert.equal(result.pagination.page, 2);
  assert.equal(result.pagination.limit, 5);
  assert.equal(options.offset, 5);
  assert.deepEqual(options.include[0].attributes, ['staffId', 'fullName', 'position', 'status']);
  assert.deepEqual(options.attributes, [
    'staffWorkAttendanceId', 'staffId', 'date', 'scheduledIn', 'scheduledOut', 'actualIn', 'actualOut', 'status'
  ]);
  assert.equal(options.include[0].where.fullName[require('sequelize').Op.like], '%May%');
});

test('staff attendance exports existing operations and returns missing records as 404', async (t) => {
  const original = models.StaffWorkAttendance.findByPk;
  t.after(() => { models.StaffWorkAttendance.findByPk = original; });
  models.StaffWorkAttendance.findByPk = async () => null;
  await assert.rejects(service.getAttendance(10),
    (error) => error.code === 'ATTENDANCE_NOT_FOUND' && error.status === 404);
  assert.deepEqual(Object.keys(service).sort(), [
    'checkIn',
    'checkOut',
    'createAttendance',
    'deleteAttendance',
    'getAttendance',
    'listAttendances',
  ]);
});
