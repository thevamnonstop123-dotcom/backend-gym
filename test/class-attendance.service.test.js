'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const service = require('../src/services/class-attendance.service');

const LOCK = { UPDATE: 'UPDATE' };

function mockTransaction(t) {
  const originals = { transaction: models.sequelize.transaction };
  t.after(() => { models.sequelize.transaction = originals.transaction; });
  models.sequelize.transaction = async (callback) => callback({ LOCK });
}

function mockFunctions(t, model, names) {
  const originals = Object.fromEntries(names.map((name) => [name, model[name]]));
  t.after(() => Object.assign(model, originals));
}

function availableClass() {
  return {
    classId: 2,
    status: 'active',
    startsAt: new Date(Date.now() - 60_000),
    endsAt: new Date(Date.now() + 60_000),
    capacity: 8
  };
}

test('listing validates filters, dates, and bounded pagination', async (t) => {
  mockFunctions(t, models.ClassAttendance, ['findAndCountAll']);
  models.ClassAttendance.findAndCountAll = async () => ({ rows: [], count: 0 });

  for (const filters of [
    { attendanceDate: '' }, { attendanceDate: null }, { classId: '0' },
    { status: 'unknown' }, { page: 0 }, { page: Number.MAX_SAFE_INTEGER },
    { limit: 0 }, { limit: 101 }
  ]) {
    await assert.rejects(service.listAttendances(filters),
      (error) => error.code === 'VALIDATION_ERROR' && error.status === 400);
  }
});

test('listing applies filters, pagination, and safe nested attribute allowlists', async (t) => {
  mockFunctions(t, models.ClassAttendance, ['findAndCountAll']);
  let options;
  models.ClassAttendance.findAndCountAll = async (value) => {
    options = value;
    return { rows: [{ classAttendanceId: 3 }], count: 21 };
  };

  const result = await service.listAttendances({
    classId: '2', attendanceDate: '2026-05-04', status: 'attended', page: '2', limit: '10'
  });
  assert.deepEqual(options.where, { classId: 2, attendanceDate: '2026-05-04', status: 'attended' });
  assert.equal(options.offset, 10);
  assert.equal(options.limit, 10);
  assert.deepEqual(options.include[0].attributes, ['classId', 'name', 'startsAt', 'endsAt', 'status', 'location']);
  assert.deepEqual(options.include[1].attributes, [['member_id', 'memberId'], ['member_code', 'memberCode'], ['full_name', 'fullName'], 'status']);
  assert.ok(!options.include[1].attributes.some((field) => ['email', 'phone', 'stripeCustomerId'].includes(field)));
  assert.deepEqual(result.pagination, {
    page: 2, limit: 10, total: 21, totalPages: 3,
    hasNextPage: true, hasPreviousPage: true
  });
});

test('detail query uses safe class, member, and attendance attributes', async (t) => {
  mockFunctions(t, models.ClassAttendance, ['findOne']);
  let options;
  models.ClassAttendance.findOne = async (value) => { options = value; return { classAttendanceId: 1 }; };
  await service.getAttendance('1');
  assert.deepEqual(options.attributes, [
    'classAttendanceId', 'attendanceDate', 'classId', 'memberId', 'guestName',
    'bookingId', 'checkedInAt', 'status'
  ]);
  assert.deepEqual(options.include.map((item) => item.attributes), [
    ['classId', 'name', 'startsAt', 'endsAt', 'status', 'location'],
    [['member_id', 'memberId'], ['member_code', 'memberCode'], ['full_name', 'fullName'], 'status']
  ]);
});

test('member attendance checks booking and writes in a class and booking locked transaction', async (t) => {
  mockTransaction(t);
  mockFunctions(t, models.GymClass, ['findByPk']);
  mockFunctions(t, models.Member, ['findByPk']);
  mockFunctions(t, models.ClassBooking, ['findOne']);
  mockFunctions(t, models.ClassAttendance, ['findOne', 'create']);
  let classOptions;
  let bookingOptions;
  let created;
  models.GymClass.findByPk = async (_id, options) => { classOptions = options; return availableClass(); };
  models.Member.findByPk = async (_id, options) => { assert.ok(options.transaction); return { status: 'active' }; };
  models.ClassBooking.findOne = async (options) => {
    bookingOptions = options;
    return { bookingId: 12, classId: 2, memberId: 5 };
  };
  models.ClassAttendance.findOne = async ({ transaction }) => { assert.ok(transaction); return null; };
  models.ClassAttendance.create = async (data, options) => { created = { data, options }; return data; };

  const result = await service.recordMemberAttendance({ classId: 2, memberId: 5 }, 8);
  assert.equal(classOptions.lock, 'UPDATE');
  assert.equal(classOptions.transaction, bookingOptions.transaction);
  assert.equal(bookingOptions.lock, 'UPDATE');
  assert.deepEqual(bookingOptions.where, { classId: 2, memberId: 5, status: 'booked' });
  assert.equal(created.data.bookingId, 12);
  assert.equal(created.data.status, 'attended');
  assert.ok(created.options.transaction);
  assert.equal(result.recordedBy, 8);
});

test('member attendance rejects duplicate rows and maps unique conflicts to 409', async (t) => {
  mockTransaction(t);
  mockFunctions(t, models.GymClass, ['findByPk']);
  mockFunctions(t, models.Member, ['findByPk']);
  mockFunctions(t, models.ClassBooking, ['findOne']);
  mockFunctions(t, models.ClassAttendance, ['findOne', 'create']);
  models.GymClass.findByPk = async () => availableClass();
  models.Member.findByPk = async () => ({ status: 'active' });
  models.ClassBooking.findOne = async () => ({ bookingId: 12, classId: 2, memberId: 5 });
  models.ClassAttendance.findOne = async () => ({ classAttendanceId: 6 });
  models.ClassAttendance.create = async () => assert.fail('duplicate attendance must not be created');
  await assert.rejects(service.recordMemberAttendance({ classId: 2, memberId: 5 }, 8),
    (error) => error.code === 'ATTENDANCE_ALREADY_RECORDED' && error.status === 409);

  models.ClassAttendance.findOne = async () => null;
  models.ClassAttendance.create = async () => {
    const error = new Error('duplicate');
    error.name = 'SequelizeUniqueConstraintError';
    throw error;
  };
  await assert.rejects(service.recordMemberAttendance({ classId: 2, memberId: 5 }, 8),
    (error) => error.code === 'ATTENDANCE_ALREADY_RECORDED' && error.status === 409);
});

test('guest attendance records once and rejects a duplicate phone check-in', async (t) => {
  mockTransaction(t);
  mockFunctions(t, models.GymClass, ['findByPk']);
  mockFunctions(t, models.ClassBooking, ['findAll']);
  mockFunctions(t, models.ClassAttendance, ['findOne', 'findAll', 'count', 'create']);
  models.GymClass.findByPk = async () => availableClass();
  models.ClassBooking.findAll = async () => [];
  models.ClassAttendance.findOne = async () => null;
  models.ClassAttendance.findAll = async () => [];
  models.ClassAttendance.count = async () => 0;
  let created;
  models.ClassAttendance.create = async (data, options) => { created = { data, options }; return data; };

  const result = await service.recordGuestAttendance({
    classId: 2, guestName: 'Guest One', guestPhone: '+95912345678'
  }, 8);
  assert.equal(result.memberId, null);
  assert.equal(result.status, 'attended');
  assert.ok(created.options.transaction);

  models.ClassAttendance.findOne = async () => ({ classAttendanceId: 7 });
  await assert.rejects(service.recordGuestAttendance({
    classId: 2, guestName: 'Guest One', guestPhone: '+95912345678'
  }, 8), (error) => error.code === 'ATTENDANCE_ALREADY_RECORDED' && error.status === 409);
});

test('cancelled class attendance cannot be reopened with transaction behavior mocked', async (t) => {
  mockTransaction(t);
  mockFunctions(t, models.ClassAttendance, ['findByPk']);
  mockFunctions(t, models.GymClass, ['findByPk']);
  let calls = 0;
  models.ClassAttendance.findByPk = async () => {
    calls++;
    return { classId: 2, status: 'cancelled', save: async () => assert.fail('must not save') };
  };
  models.GymClass.findByPk = async (_id, options) => {
    assert.equal(options.lock, 'UPDATE');
    return {};
  };
  await assert.rejects(service.updateAttendanceStatus(3, 'attended'),
    (error) => error.code === 'ATTENDANCE_STATUS_TRANSITION_INVALID' && error.status === 409);
  assert.equal(calls, 2);
});
