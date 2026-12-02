'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  AccountCreationUnavailableError,
  DuplicateEmailError,
  RoleUnavailableError,
  createUserAccount
} = require('../src/services/user.service');

function dependencies({ role = { roleId: 2, name: 'Receptionist' }, existingUser = null, createError } = {}) {
  const calls = {};
  return {
    calls,
    dependencies: {
      hashPassword: async (password) => {
        calls.password = password;
        return 'argon2id-hash';
      },
      models: {
        Role: { async findOne() { return role; } },
        User: {
          async findOne() { return existingUser; },
          async create(values) {
            calls.created = values;
            if (createError) throw createError;
            return { userId: 9, ...values };
          }
        }
      }
    }
  };
}

test('Admin account creation hashes the password and returns safe account data', async () => {
  const { dependencies: overrides, calls } = dependencies();
  const user = await createUserAccount({
    email: 'reception@example.test', password: 'password!', role: 'Receptionist'
  }, overrides);

  assert.equal(calls.password, 'password!');
  assert.deepEqual(calls.created, {
    email: 'reception@example.test', passwordHash: 'argon2id-hash', roleId: 2,
    status: 'Active', authVersion: 0
  });
  assert.deepEqual(user, {
    userId: 9, email: 'reception@example.test',
    role: { roleId: 2, name: 'Receptionist' }
  });
  assert.equal(JSON.stringify(user).includes('passwordHash'), false);
});

test('account creation rejects duplicate email before password hashing', async () => {
  const { dependencies: overrides, calls } = dependencies({ existingUser: { userId: 7 } });
  await assert.rejects(
    () => createUserAccount({ email: 'exists@example.test', password: 'password!', role: 'Receptionist' }, overrides),
    DuplicateEmailError
  );
  assert.equal(calls.password, undefined);
});

test('account creation maps database unique-constraint races to a duplicate-email response', async () => {
  const { dependencies: overrides } = dependencies({ createError: { name: 'SequelizeUniqueConstraintError' } });
  await assert.rejects(
    () => createUserAccount({ email: 'race@example.test', password: 'password!', role: 'Receptionist' }, overrides),
    DuplicateEmailError
  );
});

test('account creation rejects unavailable roles and unexpected persistence failures safely', async () => {
  const unavailable = dependencies({ role: null });
  await assert.rejects(
    () => createUserAccount({ email: 'a@example.test', password: 'password!', role: 'Admin' }, unavailable.dependencies),
    RoleUnavailableError
  );

  const broken = dependencies({ createError: new Error('database failure') });
  await assert.rejects(
    () => createUserAccount({ email: 'a@example.test', password: 'password!', role: 'Admin' }, broken.dependencies),
    AccountCreationUnavailableError
  );
});
