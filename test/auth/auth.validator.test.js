'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { validateLogin } = require('../../src/validators/auth.validator');

function validate(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    validateLogin(req, {}, (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(req.validated.body);
    });
  });
}

test('login validation normalizes email without changing the password', async () => {
  const password = ' password!';
  const credentials = await validate({
    email: '  ADMIN@EXAMPLE.TEST  ',
    password
  });

  assert.deepEqual(credentials, {
    email: 'admin@example.test',
    password
  });
});

test('login validation rejects missing or invalid credentials', async () => {
  await assert.rejects(() => validate({ email: 'admin@example.test' }), {
    code: 'VALIDATION_ERROR'
  });
  await assert.rejects(() => validate({ email: 'invalid', password: 'password!' }), {
    code: 'VALIDATION_ERROR'
  });
  await assert.rejects(() => validate({ email: 'admin@example.test', password: 'short' }), {
    code: 'VALIDATION_ERROR'
  });
});
