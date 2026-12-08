'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  AccountCreationUnavailableError,
  AdminProvisioningForbiddenError,
  DuplicateEmailError,
  RoleUnavailableError,
  createUserAccount,
  listUnlinkedUsers
} = require('../../src/services/user.service');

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

test('ordinary account creation hashes the password and returns safe account data', async () => {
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
    () => createUserAccount({ email: 'a@example.test', password: 'password!', role: 'Receptionist' }, unavailable.dependencies),
    RoleUnavailableError
  );

  const broken = dependencies({ createError: new Error('database failure') });
  await assert.rejects(
    () => createUserAccount({ email: 'a@example.test', password: 'password!', role: 'Receptionist' }, broken.dependencies),
    AccountCreationUnavailableError
  );
});

test('direct user service calls cannot create Admin accounts', async () => {
  const { dependencies: overrides, calls } = dependencies();
  await assert.rejects(
    () => createUserAccount({ email: 'admin@example.test', password: 'password!', role: 'Admin' }, overrides),
    AdminProvisioningForbiddenError
  );
  assert.equal(calls.password, undefined);
});

test('unlinked user listing filters in MySQL and returns only safe account fields', async () => {
  const calls = {};
  const result = await listUnlinkedUsers({ page: 2, limit: 10 }, {
    models: {
      User: {
        async findAndCountAll(options) {
          calls.options = options;
          return {
            count: 11,
            rows: [{
              userId: 12,
              email: 'eligible@example.test',
              status: 'Active',
              passwordHash: 'must-not-be-returned',
              authVersion: 4,
              role: { roleId: 2, name: 'Receptionist' }
            }]
          };
        }
      },
      Role: {},
      Staff: {}
    }
  });

  assert.equal(calls.options.where.status, 'Active');
  assert.equal(calls.options.where['$staff.staff_id$'], null);
  assert.equal(calls.options.distinct, true);
  assert.equal(calls.options.col, 'user_id');
  assert.deepEqual(calls.options.order, [['userId', 'ASC']]);
  assert.equal(calls.options.offset, 10);
  assert.equal(calls.options.limit, 10);
  assert.deepEqual(result, {
    users: [{
      userId: 12,
      email: 'eligible@example.test',
      status: 'Active',
      role: { roleId: 2, name: 'Receptionist' }
    }],
    pagination: { page: 2, limit: 10, total: 11, totalPages: 2 }
  });
  assert.equal(JSON.stringify(result).includes('passwordHash'), false);
  assert.equal(JSON.stringify(result).includes('authVersion'), false);
});
