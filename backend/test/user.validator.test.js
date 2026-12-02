'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { validateCreateUser } = require('../src/validators/user.validator');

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
    { email: 'invalid', password: 'password!', role: 'Admin' },
    { email: 'a@example.test', password: 'short', role: 'Admin' },
    { email: 'a@example.test', password: 'password!', role: 'Owner' },
    { email: 'a@example.test', password: 'password!', role: 'Admin', status: 'Inactive' },
    { email: 'a@example.test', password: 'password!', role: 'Admin', authVersion: 99 },
    { email: 'a@example.test', password: 'password!', role: 'Admin', roleId: 2 }
  ]) {
    await assert.rejects(() => validate(body), { code: 'VALIDATION_ERROR' });
  }
});
