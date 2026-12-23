'use strict';
// Existing booking unit fixtures isolate notification delivery.
require('../src/services/notification.service').bookingEvent = async () => null;

const assert = require('node:assert/strict');
const test = require('node:test');
const models = require('../src/models');
const service = require('../src/services/class-booking.service');

function mockTransaction(t) {
  const originals = {
    transaction: models.sequelize.transaction,
    classFind: models.GymClass.findByPk,
    memberFind: models.Member.findByPk,
    bookingFind: models.ClassBooking.findOne,
    bookingCount: models.ClassBooking.count,
    bookingCreate: models.ClassBooking.create
  };
  t.after(() => {
    models.sequelize.transaction = originals.transaction;
    models.GymClass.findByPk = originals.classFind;
    models.Member.findByPk = originals.memberFind;
    models.ClassBooking.findOne = originals.bookingFind;
    models.ClassBooking.count = originals.bookingCount;
    models.ClassBooking.create = originals.bookingCreate;
  });
  models.sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });
}

test('booking validates IDs before querying MySQL', async () => {
  await assert.rejects(service.createBooking({ classId: '0', memberId: 2 }, 3),
    (error) => error.code === 'VALIDATION_ERROR' && error.status === 400);
  await assert.rejects(service.getBooking('abc'),
    (error) => error.code === 'VALIDATION_ERROR' && error.status === 400);
});

test('booking locks class row and rejects a full class', async (t) => {
  mockTransaction(t);
  let classOptions;
  models.GymClass.findByPk = async (_id, options) => {
    classOptions = options;
    return { classId: 5, status: 'scheduled', startsAt: new Date(Date.now() + 60_000), capacity: 1 };
  };
  models.Member.findByPk = async () => ({ status: 'active' });
  models.ClassBooking.findOne = async () => null;
  models.ClassBooking.count = async () => 1;
  models.ClassBooking.create = async () => assert.fail('must not create a full class booking');

  await assert.rejects(service.createBooking({ classId: 5, memberId: 9 }, 3),
    (error) => error.code === 'CLASS_FULL' && error.status === 409);
  assert.equal(classOptions.lock, 'UPDATE');
});

test('concurrent bookings cannot exceed a class capacity of one', async (t) => {
  mockTransaction(t);
  let held = false;
  const waiters = [];
  const bookings = [];
  const acquire = async () => {
    if (!held) { held = true; return; }
    await new Promise((resolve) => waiters.push(resolve));
  };
  const release = () => {
    const next = waiters.shift();
    if (next) next();
    else held = false;
  };
  models.sequelize.transaction = async (callback) => {
    try { return await callback({ LOCK: { UPDATE: 'UPDATE' } }); }
    finally { release(); }
  };
  models.GymClass.findByPk = async (_id, options) => {
    assert.equal(options.lock, 'UPDATE');
    await acquire();
    return { classId: 5, status: 'scheduled', startsAt: new Date(Date.now() + 60_000), capacity: 1 };
  };
  models.Member.findByPk = async () => ({ status: 'active' });
  models.ClassBooking.findOne = async ({ where }) => bookings.find((b) =>
    b.classId === where.classId && b.memberId === where.memberId && b.status === where.status) || null;
  models.ClassBooking.count = async ({ where }) => bookings.filter((b) =>
    b.classId === where.classId && b.status === where.status).length;
  models.ClassBooking.create = async (payload) => {
    const booking = { bookingId: bookings.length + 1, ...payload };
    bookings.push(booking);
    return booking;
  };
  const results = await Promise.allSettled([
    service.createBooking({ classId: 5, memberId: 9 }, 3),
    service.createBooking({ classId: 5, memberId: 10 }, 3)
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.filter((r) => r.status === 'rejected' && r.reason.code === 'CLASS_FULL').length, 1);
  assert.equal(bookings.length, 1);
});

test('cancelled booking can be replaced while an active duplicate is rejected', async (t) => {
  mockTransaction(t);
  models.GymClass.findByPk = async () => ({ classId: 5, status: 'scheduled', startsAt: new Date(Date.now() + 60_000), capacity: 2 });
  models.Member.findByPk = async () => ({ status: 'active' });
  models.ClassBooking.findOne = async () => null;
  models.ClassBooking.count = async () => 0;
  models.ClassBooking.create = async (payload) => ({ bookingId: 10, ...payload });
  const result = await service.createBooking({ classId: 5, memberId: 9 }, 3);
  assert.equal(result.status, 'booked');

  models.ClassBooking.findOne = async () => ({ bookingId: 11 });
  await assert.rejects(service.createBooking({ classId: 5, memberId: 9 }, 3),
    (error) => error.code === 'BOOKING_ALREADY_EXISTS' && error.status === 409);
});

test('cancellation validates state and records cancelling user', async (t) => {
  mockTransaction(t);
  const booking = { status: 'booked', async save() { this.saved = true; } };
  models.ClassBooking.findByPk = async (_id, options) => {
    assert.equal(options.lock, 'UPDATE');
    return booking;
  };
  const result = await service.cancelBooking(10, 3);
  assert.equal(result.status, 'cancelled');
  assert.equal(result.cancelledBy, 3);
  assert.equal(result.saved, true);
});
