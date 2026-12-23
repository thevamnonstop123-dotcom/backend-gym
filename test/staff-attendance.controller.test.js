'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const service = require('../src/services/staff-attendance.service');
const controller = require('../src/controllers/staff-attendance.controller');

function response() {
  return { statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; } };
}

test('staff attendance controller returns list and detail responses', async (t) => {
  const originals = [service.listAttendances, service.getAttendance];
  t.after(() => { [service.listAttendances, service.getAttendance] = originals; });
  service.listAttendances = async (query) => ({ data: [], pagination: { page: 1, ...query } });
  service.getAttendance = async (id) => ({ staffWorkAttendanceId: Number(id) });

  const listRes = response();
  await controller.listAttendances({ query: { search: 'Lee' } }, listRes, () => {});
  assert.equal(listRes.statusCode, 200);
  assert.deepEqual(listRes.body.data, []);
  assert.equal(listRes.body.pagination.search, 'Lee');

  const detailRes = response();
  await controller.getAttendance({ params: { id: '8' } }, detailRes, () => {});
  assert.equal(detailRes.statusCode, 200);
  assert.equal(detailRes.body.data.staffWorkAttendanceId, 8);
});

test('staff attendance controller forwards service errors', async (t) => {
  const original = service.listAttendances;
  const expected = new Error('failure');
  t.after(() => { service.listAttendances = original; });
  service.listAttendances = async () => { throw expected; };
  let received;
  await controller.listAttendances({ query: {} }, response(), (error) => { received = error; });
  assert.equal(received, expected);
});
