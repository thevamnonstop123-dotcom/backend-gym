'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createCreateUserHandler } = require('../../src/controllers/user.controller');

test('user creation controller returns 201 with safe account data', async () => {
  const user = { userId: 9, email: 'new@example.test', role: { roleId: 2, name: 'Receptionist' } };
  const handler = createCreateUserHandler(async () => user);
  const calls = {};
  const response = {
    status(status) { calls.status = status; return this; },
    json(body) { calls.body = body; return this; }
  };
  await handler({ validated: { body: {} } }, response, (error) => { throw error; });
  assert.equal(calls.status, 201);
  assert.deepEqual(calls.body, { data: { user } });
  assert.equal(JSON.stringify(calls.body).includes('passwordHash'), false);
});
