'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const service = require('../src/services/class-attendance.service');
const controller = require('../src/controllers/class-attendance.controller');

function makeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('class attendance controller returns list and detail payloads', async (t) => {
  const originals = [service.listAttendances, service.getAttendance];
  t.after(() => { [service.listAttendances, service.getAttendance] = originals; });
  const result = { data: [{ classAttendanceId: 1 }], pagination: { page: 1, limit: 20 } };
  service.listAttendances = async (query, user) => {
    assert.deepEqual(query, { page: '1' });
    assert.equal(user.userId, 3);
    return result;
  };
  service.getAttendance = async (id, user) => {
    assert.equal(id, '1');
    assert.equal(user.userId, 3);
    return { classAttendanceId: 1 };
  };

  const listRes = makeResponse();
  await controller.listAttendances({ query: { page: '1' }, user: { userId: 3 } }, listRes, () => {});
  assert.equal(listRes.statusCode, 200);
  assert.deepEqual(listRes.body, { success: true, ...result });

  const detailRes = makeResponse();
  await controller.getAttendance({ params: { id: '1' }, user: { userId: 3 } }, detailRes, () => {});
  assert.equal(detailRes.statusCode, 200);
  assert.equal(detailRes.body.data.classAttendanceId, 1);
});

test('class attendance controller maps writes to service and forwards errors', async (t) => {
  const originals = [
    service.recordMemberAttendance,
    service.recordGuestAttendance,
    service.updateAttendanceStatus
  ];
  t.after(() => {
    [service.recordMemberAttendance, service.recordGuestAttendance, service.updateAttendanceStatus] = originals;
  });
  const expected = new Error('expected');
  service.recordMemberAttendance = async (body, userId) => {
    assert.deepEqual(body, { classId: 2 });
    assert.equal(userId, 3);
    throw expected;
  };
  service.recordGuestAttendance = async () => ({ classAttendanceId: 2 });
  service.updateAttendanceStatus = async (id, status) => ({ id, status });

  let received;
  await controller.recordMemberAttendance(
    { body: { classId: 2 }, user: { userId: 3 } }, makeResponse(),
    (error) => { received = error; }
  );
  assert.equal(received, expected);

  const guestRes = makeResponse();
  await controller.recordGuestAttendance({ body: {}, user: { userId: 3 } }, guestRes, () => {});
  assert.equal(guestRes.statusCode, 201);
  assert.equal(guestRes.body.data.classAttendanceId, 2);

  const statusRes = makeResponse();
  await controller.updateAttendanceStatus({ params: { id: '4' }, body: { status: 'missed' } }, statusRes, () => {});
  assert.equal(statusRes.statusCode, 200);
  assert.deepEqual(statusRes.body.data, { id: '4', status: 'missed' });
});
