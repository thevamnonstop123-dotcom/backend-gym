'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  createCreateStaffHandler,
  createChangeStaffRoleHandler,
  createGetStaffByIdHandler,
  createListStaffHandler,
  createUpdateStaffHandler
} = require('../../src/controllers/staff.controller');

test('staff controller returns the safe staff response with HTTP 201', async () => {
  const handler = createCreateStaffHandler(async () => ({ staffId: 1, fullName: 'John Smith', user: null }));
  const response = {
    statusCode: null,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; }
  };

  await handler({ validated: { body: { fullName: 'John Smith' } } }, response, assert.fail);
  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.payload, { data: { staff: { staffId: 1, fullName: 'John Smith', user: null } } });
});

test('staff read controllers return list, detail, and update response contracts', async () => {
  const response = {
    statusCode: null,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; }
  };
  const staff = { staffId: 1, fullName: 'John Smith', user: null };

  await createListStaffHandler(async () => ({ staff: [staff], pagination: { page: 1 } }))(
    { validated: { query: {} } }, response, assert.fail
  );
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.payload, { data: { staff: [staff], pagination: { page: 1 } } });

  await createGetStaffByIdHandler(async () => staff)(
    { validated: { params: { staffId: 1 } } }, response, assert.fail
  );
  assert.deepEqual(response.payload, { data: { staff } });

  await createUpdateStaffHandler(async () => staff)(
    { validated: { params: { staffId: 1 }, body: { fullName: 'John Smith' } } }, response, assert.fail
  );
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.payload, { data: { staff } });
});

test('staff role-change controller returns the safe staff response', async () => {
  const response = {
    statusCode: null,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; }
  };
  const staff = { staffId: 7, fullName: 'John Smith', user: { userId: 9, role: { name: 'Accountant' } } };
  await createChangeStaffRoleHandler(async (staffId, role, actingUserId) => {
    assert.equal(staffId, 7);
    assert.equal(role, 'Accountant');
    assert.equal(actingUserId, 3);
    return staff;
  })({
    validated: { params: { staffId: 7 }, body: { role: 'Accountant' } },
    user: { userId: 3 }
  }, response, assert.fail);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.payload, { data: { staff } });
});
