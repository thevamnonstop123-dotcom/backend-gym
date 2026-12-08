'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  AdminLifecycleConflictError,
  AdminLifecycleNotFoundError,
  AdminLifecycleUnavailableError,
  changeAdminStatus
} = require('../../src/scripts/admin-lifecycle');

function createAdmin(userId, email, status = 'Active') {
  const user = { userId, email, status, roleId: 1, authVersion: 2 };
  user.update = async (values, options) => {
    Object.assign(user, values);
    user.updateOptions = options;
  };
  return user;
}

function createDependencies({ admins, staff = [], sessionUpdateError } = {}) {
  const calls = [];
  let rolledBack = false;
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const models = {
    sequelize: {
      async transaction(callback) {
        try {
          return await callback(transaction);
        } catch (error) {
          rolledBack = true;
          throw error;
        }
      }
    },
    Role: {
      async findOne() { return { roleId: 1, name: 'Admin' }; },
      async findByPk(roleId, options) { calls.push(['role', { roleId, options }]); return { roleId, name: 'Admin' }; }
    },
    User: {
      async findAll(options) { calls.push(['users', options]); return admins; }
    },
    Staff: {
      async findAll(options) { calls.push(['staff', options]); return staff; }
    },
    AuthSession: {
      async update(values, options) {
        calls.push(['sessions', { values, options }]);
        if (sessionUpdateError) throw sessionUpdateError;
        return [1];
      }
    }
  };
  return { calls, admins, dependencies: { models }, get rolledBack() { return rolledBack; } };
}

test('Admin deactivation locks users, role, staff, and sessions then revokes active sessions', async () => {
  const target = createAdmin(2, 'target@example.test');
  const other = createAdmin(5, 'other@example.test');
  const fixture = createDependencies({ admins: [target, other] });

  const result = await changeAdminStatus(fixture.dependencies.models, target.email, 'Inactive');

  assert.deepEqual(fixture.calls.map(([name]) => name), ['users', 'role', 'staff', 'sessions']);
  assert.equal(fixture.calls[0][1].lock, 'UPDATE');
  assert.deepEqual(fixture.calls[0][1].order, [['userId', 'ASC']]);
  assert.equal(fixture.calls[1][1].options.lock, 'UPDATE');
  assert.equal(fixture.calls[2][1].lock, 'UPDATE');
  assert.deepEqual(fixture.calls[3][1].options.where, { userId: 2, revokedAt: null });
  assert.deepEqual(target, {
    userId: 2, email: 'target@example.test', status: 'Inactive', roleId: 1, authVersion: 3,
    update: target.update, updateOptions: target.updateOptions
  });
  assert.deepEqual(result, { email: target.email, status: 'Inactive', changed: true });
});

test('Admin lifecycle protects the final eligible Admin and treats unchanged status as a no-op', async () => {
  const onlyAdmin = createAdmin(2, 'only@example.test');
  const protectedFixture = createDependencies({ admins: [onlyAdmin] });
  await assert.rejects(
    () => changeAdminStatus(protectedFixture.dependencies.models, onlyAdmin.email, 'Inactive'),
    AdminLifecycleConflictError
  );

  const inactiveAdmin = createAdmin(2, 'inactive@example.test', 'Inactive');
  const activeAdmin = createAdmin(5, 'active@example.test');
  const noOpFixture = createDependencies({ admins: [inactiveAdmin, activeAdmin] });
  const result = await changeAdminStatus(noOpFixture.dependencies.models, inactiveAdmin.email, 'Inactive');
  assert.equal(noOpFixture.calls.some(([name]) => name === 'sessions'), false);
  assert.equal(inactiveAdmin.authVersion, 2);
  assert.deepEqual(result, { email: inactiveAdmin.email, status: 'Inactive', changed: false });
});

test('Admin lifecycle rejects missing and non-Admin accounts and preserves auth version on reactivation', async () => {
  const activeAdmin = createAdmin(5, 'active@example.test');
  const missing = createDependencies({ admins: [activeAdmin] });
  await assert.rejects(
    () => changeAdminStatus(missing.dependencies.models, 'missing@example.test', 'Inactive'),
    AdminLifecycleNotFoundError
  );

  const inactiveAdmin = createAdmin(2, 'inactive@example.test', 'Inactive');
  const fixture = createDependencies({ admins: [inactiveAdmin, activeAdmin] });
  const result = await changeAdminStatus(fixture.dependencies.models, inactiveAdmin.email, 'Active');
  assert.equal(inactiveAdmin.authVersion, 2);
  assert.equal(fixture.calls.some(([name]) => name === 'sessions'), false);
  assert.deepEqual(result, { email: inactiveAdmin.email, status: 'Active', changed: true });
});

test('Admin deactivation rolls back when session revocation fails', async () => {
  const target = createAdmin(2, 'target@example.test');
  const other = createAdmin(5, 'other@example.test');
  const fixture = createDependencies({ admins: [target, other], sessionUpdateError: new Error('database failure') });

  await assert.rejects(
    () => changeAdminStatus(fixture.dependencies.models, target.email, 'Inactive'),
    AdminLifecycleUnavailableError
  );
  assert.equal(fixture.rolledBack, true);
});
