'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const ROLES = require('../../src/constants/rbac/roles');
const authorize = require('../../src/middleware/auth/authorize');

const {
  AuthorizationForbiddenError,
  AuthorizationRequiredError
} = authorize;

function run(middleware, user) {
  let nextError;
  middleware({ user }, {}, (error) => { nextError = error; });
  return nextError;
}

test('Admin-only authorization grants Admin access', () => {
  const error = run(authorize(ROLES.ADMIN), { role: { name: ROLES.ADMIN } });
  assert.equal(error, undefined);
});

test('Admin-only authorization denies every other fixed role', () => {
  for (const role of [ROLES.RECEPTIONIST, ROLES.TRAINER, ROLES.ACCOUNTANT]) {
    const error = run(authorize(ROLES.ADMIN), { role: { name: role } });
    assert.ok(error instanceof AuthorizationForbiddenError);
    assert.equal(error.status, 403);
    assert.equal(error.code, 'FORBIDDEN');
  }
});

test('authorization allows any explicitly permitted role', () => {
  const middleware = authorize(ROLES.ADMIN, ROLES.RECEPTIONIST);
  assert.equal(run(middleware, { role: { name: ROLES.ADMIN } }), undefined);
  assert.equal(run(middleware, { role: { name: ROLES.RECEPTIONIST } }), undefined);
  assert.ok(run(middleware, { role: { name: ROLES.TRAINER } }) instanceof AuthorizationForbiddenError);
});

test('authorization returns 401 when authentication context is missing', () => {
  for (const user of [undefined, {}, { role: {} }]) {
    const error = run(authorize(ROLES.ADMIN), user);
    assert.ok(error instanceof AuthorizationRequiredError);
    assert.equal(error.status, 401);
    assert.equal(error.code, 'AUTHENTICATION_REQUIRED');
  }
});

test('authorization denies unknown roles', () => {
  const error = run(authorize(ROLES.ADMIN), { role: { name: 'Owner' } });
  assert.ok(error instanceof AuthorizationForbiddenError);
  assert.equal(error.status, 403);
});

test('authorization rejects invalid allowed-role configuration', () => {
  assert.throws(() => authorize(), TypeError);
  assert.throws(() => authorize('Owner'), TypeError);
  assert.throws(() => authorize(ROLES.ADMIN, ''), TypeError);
});
