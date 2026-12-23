
'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const attendanceService = require('../../src/services/gym-attendance.service');

const {
  listAttendances,
  getAttendance,
  checkIn,
  checkOut
} = require('../../src/controllers/gym-attendance.controller');

function mockResponse() {
  return {
    statusCode: null,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('listAttendances returns HTTP 200 with attendance data', async (t) => {
  const original = attendanceService.listAttendances;

  t.after(() => {
    attendanceService.listAttendances = original;
  });

  const result = {
    data: [{ attendanceId: 1 }],
    pagination: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
  };

  attendanceService.listAttendances = async () => result;

  const req = { query: {} };
  const res = mockResponse();
  let nextError;

  await listAttendances(req, res, (error) => {
    nextError = error;
  });

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body, { success: true, ...result });
});

test('getAttendance returns HTTP 200 with one record', async (t) => {
  const original = attendanceService.getAttendance;

  t.after(() => {
    attendanceService.getAttendance = original;
  });

  const record = { attendanceId: 1 };

  attendanceService.getAttendance = async () => record;

  const req = { params: { id: '1' } };
  const res = mockResponse();

  await getAttendance(req, res, () => {});

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data, record);
});

test('checkIn returns HTTP 201 and uses authenticated user ID', async (t) => {
  const original = attendanceService.checkIn;

  t.after(() => {
    attendanceService.checkIn = original;
  });

  let receivedArgs;

  attendanceService.checkIn = async (...args) => {
    receivedArgs = args;
    return { attendanceId: 1 };
  };

  const req = {
    body: { memberId: 10, userId: 999 },
    user: { userId: 2 }
  };

  const res = mockResponse();

  await checkIn(req, res, () => {});

  assert.deepEqual(receivedArgs, [10, 2]);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.message, 'Member checked in successfully');
});

test('checkOut returns HTTP 200 and uses authenticated user ID', async (t) => {
  const original = attendanceService.checkOut;

  t.after(() => {
    attendanceService.checkOut = original;
  });

  let receivedArgs;

  attendanceService.checkOut = async (...args) => {
    receivedArgs = args;
    return { attendanceId: 1 };
  };

  const req = {
    params: { memberId: '10' },
    user: { userId: 2 }
  };

  const res = mockResponse();

  await checkOut(req, res, () => {});

  assert.deepEqual(receivedArgs, ['10', 2]);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.message, 'Member checked out successfully');
});

test('controller forwards service errors to next middleware', async (t) => {
  const original = attendanceService.listAttendances;
  const expectedError = new Error('Database error');

  t.after(() => {
    attendanceService.listAttendances = original;
  });

  attendanceService.listAttendances = async () => {
    throw expectedError;
  };

  const req = { query: {} };
  const res = mockResponse();
  let receivedError;

  await listAttendances(req, res, (error) => {
    receivedError = error;
  });

  assert.equal(receivedError, expectedError);
});
