'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  validateCreateUser,
  validateUnlinkedUsers
} = require('../../src/validators/user.validator');

function validate(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    validateCreateUser(req, {}, (error) => error ? reject(error) : resolve(req.validated.body));
  });
}

test('user creation validation normalizes the email and accepts fixed roles', async () => {
  const values = await validate({
    email: '  RECEPTION@EXAMPLE.TEST ', password: 'password!', role: 'Receptionist'
  });
  assert.deepEqual(values, {
    email: 'reception@example.test', password: 'password!', role: 'Receptionist'
  });
});

test('user creation validation rejects invalid email, password, role, and system fields', async () => {
  for (const body of [
    { email: 'invalid', password: 'password!', role: 'Receptionist' },
    { email: 'a@example.test', password: 'short', role: 'Receptionist' },
    { email: 'a@example.test', password: 'password!', role: 'Owner' },
    { email: 'a@example.test', password: 'password!', role: 'Receptionist', status: 'Inactive' },
    { email: 'a@example.test', password: 'password!', role: 'Receptionist', authVersion: 99 },
    { email: 'a@example.test', password: 'password!', role: 'Receptionist', roleId: 2 }
  ]) {
    await assert.rejects(() => validate(body), { code: 'VALIDATION_ERROR' });
  }
});

test('user creation validation forbids the Admin role while allowing ordinary system roles', async () => {
  for (const role of ['Receptionist', 'Trainer', 'Accountant']) {
    const values = await validate({ email: `${role}@example.test`, password: 'password!', role });
    assert.equal(values.role, role);
  }
  await assert.rejects(
    () => validate({ email: 'admin@example.test', password: 'password!', role: 'Admin' }),
    { status: 403, code: 'ADMIN_PROVISIONING_FORBIDDEN' }
  );
});

test('unlinked user pagination accepts bounded positive integers', async () => {
  const req = { query: { page: '2', limit: '25' } };
  await new Promise((resolve, reject) => {
    validateUnlinkedUsers(req, {}, (error) => error ? reject(error) : resolve());
  });
  assert.deepEqual(req.validated.query, { page: 2, limit: 25 });
});

test('unlinked user pagination rejects invalid, unsafe, and unsupported query values', async () => {
  for (const query of [
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { limit: '0' },
    { limit: '101' },
    { page: '9007199254740992' },
    { search: 'unexpected' }
  ]) {
    const req = { query };
    await assert.rejects(
      () => new Promise((resolve, reject) => {
        validateUnlinkedUsers(req, {}, (error) => error ? reject(error) : resolve());
      }),
      { code: 'VALIDATION_ERROR' }
    );
  }
});
