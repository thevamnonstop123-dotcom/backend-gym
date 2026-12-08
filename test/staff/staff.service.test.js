'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');
const {
  AccountAlreadyLinkedError,
  AccountUnavailableError,
  AdminRoleChangeForbiddenError,
  AdminProvisioningForbiddenError,
  DuplicateEmailError,
  ExistingAccountNotFoundError,
  StaffAccountAssignmentConflictError,
  StaffContactEmailAlreadyExistsError,
  StaffNotFoundError,
  StaffPhoneAlreadyExistsError,
  StaffCreationUnavailableError,
  StaffAccountRequiredError,
  StaffStatusChangeForbiddenError,
  StaffUpdateUnavailableError,
  createStaff,
  assignStaffAccount,
  changeStaffRole,
  changeStaffStatus,
  getStaffById,
  listStaff,
  updateStaff
} = require('../../src/services/staff/staff.service');

function createDependencies({ existingUser = null, existingStaff = null, createUserError, createStaffError } = {}) {
  const calls = [];
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const models = {
    sequelize: { transaction: async (callback) => callback(transaction) },
    Role: {
      async findOne(options) {
        calls.push(['role', options]);
        return { roleId: 2, name: options.where.name };
      },
      async findByPk(roleId, options) {
        calls.push(['role', { roleId, ...options }]);
        return { roleId, name: 'Receptionist' };
      }
    },
    User: {
      async findOne(options) {
        calls.push(['user', options]);
        return null;
      },
      async findByPk(_userId, options) {
        calls.push(['user', options]);
        return existingUser;
      },
      async create(values, options) {
        calls.push(['createUser', { values, options }]);
        if (createUserError) throw createUserError;
        return { userId: 9, ...values };
      }
    },
    Staff: {
      async findOne(options) {
        calls.push(['staff', options]);
        return existingStaff;
      },
      async create(values, options) {
        calls.push(['createStaff', { values, options }]);
        if (createStaffError) throw createStaffError;
        return { staffId: 12, ...values };
      }
    }
  };
  return { calls, dependencies: { models, hashPassword: async () => 'argon2id-hash' } };
}

const staffFields = {
  fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null,
  salaryType: null, baseSalary: null, image: null
};
const staffWriteFields = {
  fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null,
  salaryType: null, baseSalary: null
};

test('staff creation without an account creates only a staff record and returns safe data', async () => {
  const { dependencies, calls } = createDependencies();
  const staff = await createStaff({ ...staffFields, account: { mode: 'none' } }, dependencies);

  assert.deepEqual(calls, [[
    'createStaff', { values: { ...staffWriteFields, userId: null, status: 'Active' }, options: undefined }
  ]]);
  assert.deepEqual(staff, { staffId: 12, ...staffFields, status: 'Active', user: null });
});

test('staff creation persists salary strings and never writes an image from request data', async () => {
  const { dependencies, calls } = createDependencies();
  const staff = await createStaff({
    ...staffWriteFields,
    salaryType: 'monthly',
    baseSalary: '125000.50',
    image: 'request-image-must-not-be-written.png',
    account: { mode: 'none' }
  }, dependencies);

  assert.deepEqual(calls[0][1].values, {
    ...staffWriteFields,
    salaryType: 'monthly',
    baseSalary: '125000.50',
    userId: null,
    status: 'Active'
  });
  assert.equal(Object.hasOwn(calls[0][1].values, 'image'), false);
  assert.equal(staff.salaryType, 'monthly');
  assert.equal(staff.baseSalary, '125000.50');
  assert.equal(staff.image, null);
});

function assignmentDependencies({ staff, selectedUser, existingEmail, createError, updateError } = {}) {
  const calls = [];
  let rolledBack = false;
  const targetStaff = staff === undefined ? { staffId: 7, ...staffFields, status: 'Active', userId: null } : staff;
  const user = selectedUser || { userId: 9, email: 'selected@example.test', status: 'Active', roleId: 2, passwordHash: 'preserved-hash' };
  const actor = { userId: 3, email: 'admin@example.test', status: 'Active', roleId: 1 };
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  if (targetStaff) {
    targetStaff.update = async (values) => { calls.push(['staffUpdate', values]); if (updateError) throw updateError; Object.assign(targetStaff, values); };
  }
  const models = {
    sequelize: { async transaction(callback) { try { return await callback(transaction); } catch (error) { rolledBack = true; throw error; } } },
    User: {
      async findAll() { return [actor, ...(selectedUser === null ? [] : [user])]; },
      async findOne() { return existingEmail ? { userId: 20 } : null; },
      async create(values) { calls.push(['createUser', values]); if (createError) throw createError; return { userId: 10, ...values }; }
    },
    Role: { async findAll() { return [{ roleId: 1, name: 'Admin' }, { roleId: 2, name: 'Receptionist' }, { roleId: 3, name: 'Trainer' }, { roleId: 4, name: 'Accountant' }]; } },
    Staff: {
      async findByPk() { return targetStaff; },
      async findAll() { return [targetStaff]; }
    }
  };
  return { calls, get rolledBack() { return rolledBack; }, dependencies: { models, hashPassword: async () => 'hash' } };
}

test('staff account assignment creates a safe ordinary account or links an existing one', async () => {
  const fresh = assignmentDependencies();
  const newAccount = await assignStaffAccount(7, { mode: 'new', email: 'new@example.test', password: 'password8', role: 'Trainer' }, 3, fresh.dependencies);
  assert.deepEqual(fresh.calls[0], ['createUser', { email: 'new@example.test', passwordHash: 'hash', roleId: 3, status: 'Active', authVersion: 0 }]);
  assert.equal(newAccount.user.role.name, 'Trainer');
  assert.equal(JSON.stringify(newAccount).includes('passwordHash'), false);

  const existing = assignmentDependencies();
  const linked = await assignStaffAccount(7, { mode: 'existing', userId: 9 }, 3, existing.dependencies);
  assert.equal(existing.calls.some(([name]) => name === 'createUser'), false);
  assert.equal(linked.user.email, 'selected@example.test');
  assert.equal(linked.user.status, 'Active');
  assert.equal(linked.user.role.name, 'Receptionist');
});

test('staff account assignment rejects invalid account eligibility and rolls back a failed link', async () => {
  const missingStaff = assignmentDependencies({ staff: null });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'existing', userId: 9 }, 3, missingStaff.dependencies), StaffNotFoundError);
  const missingUser = assignmentDependencies({ selectedUser: null });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'existing', userId: 9 }, 3, missingUser.dependencies), ExistingAccountNotFoundError);
  const inactiveStaff = assignmentDependencies({ staff: { staffId: 7, ...staffFields, status: 'Inactive', userId: null } });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, inactiveStaff.dependencies), { status: 409 });
  const linkedStaff = assignmentDependencies({ staff: { staffId: 7, ...staffFields, status: 'Active', userId: 9 } });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, linkedStaff.dependencies), { status: 409 });
  const inactiveUser = assignmentDependencies({ selectedUser: { userId: 9, email: 'x@example.test', status: 'Inactive', roleId: 2 } });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'existing', userId: 9 }, 3, inactiveUser.dependencies), AccountUnavailableError);
  const duplicate = assignmentDependencies({ existingEmail: true });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, duplicate.dependencies), DuplicateEmailError);
  const failedLink = assignmentDependencies({ updateError: new Error('link failed') });
  await assert.rejects(() => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, failedLink.dependencies), /Unable to assign/);
  assert.equal(failedLink.rolledBack, true);
});

test('account assignment classifies unique-constraint failures without misclassifying unknown ones', async () => {
  const duplicateEmail = assignmentDependencies({
    createError: {
      name: 'SequelizeUniqueConstraintError',
      errors: [{ path: 'email' }],
      constraint: 'users_email_unique'
    }
  });
  await assert.rejects(
    () => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, duplicateEmail.dependencies),
    (error) => error instanceof DuplicateEmailError && error.code === 'EMAIL_ALREADY_EXISTS'
  );

  const duplicateLink = assignmentDependencies({
    updateError: {
      name: 'SequelizeUniqueConstraintError',
      errors: [{ path: 'userId' }],
      constraint: 'staff_user_id_unique'
    }
  });
  await assert.rejects(
    () => assignStaffAccount(7, { mode: 'existing', userId: 9 }, 3, duplicateLink.dependencies),
    (error) => error instanceof StaffAccountAssignmentConflictError && error.code === 'STAFF_ACCOUNT_ASSIGNMENT_CONFLICT'
  );

  const unknownConstraint = assignmentDependencies({
    createError: {
      name: 'SequelizeUniqueConstraintError',
      errors: [{ path: 'other_field' }],
      constraint: 'other_unique'
    }
  });
  await assert.rejects(
    () => assignStaffAccount(7, { mode: 'new', email: 'x@example.test', password: 'password8', role: 'Trainer' }, 3, unknownConstraint.dependencies),
    { code: 'STAFF_ACCOUNT_ASSIGNMENT_UNAVAILABLE' }
  );
});

test('new-account staff creation creates the user and staff in one transaction', async () => {
  const { dependencies, calls } = createDependencies();
  const staff = await createStaff({
    ...staffFields,
    account: { mode: 'new', email: 'john@example.test', password: 'password8', role: 'Receptionist' }
  }, dependencies);

  assert.deepEqual(calls.map(([name]) => name), ['user', 'role', 'createUser', 'createStaff']);
  assert.deepEqual(calls[2][1].values, {
    email: 'john@example.test', passwordHash: 'argon2id-hash', roleId: 2, status: 'Active', authVersion: 0
  });
  assert.deepEqual(calls[3][1].values, { ...staffWriteFields, userId: 9, status: 'Active' });
  assert.deepEqual(staff.user, {
    userId: 9, email: 'john@example.test', status: 'Active', role: { roleId: 2, name: 'Receptionist' }
  });
});

test('existing-account staff creation locks user, role, then staff before linking', async () => {
  const existingUser = { userId: 5, email: 'existing@example.test', status: 'Active', roleId: 2 };
  const { dependencies, calls } = createDependencies({ existingUser });
  const staff = await createStaff({ ...staffFields, account: { mode: 'existing', userId: 5 } }, dependencies);

  assert.deepEqual(calls.map(([name]) => name), ['user', 'role', 'staff', 'createStaff']);
  assert.equal(calls[0][1].lock, 'UPDATE');
  assert.equal(calls[1][1].lock, 'UPDATE');
  assert.equal(calls[2][1].lock, 'UPDATE');
  assert.deepEqual(staff.user, {
    userId: 5, email: 'existing@example.test', status: 'Active', role: { roleId: 2, name: 'Receptionist' }
  });
});

test('staff creation reports account conflicts and rolls back transaction failures', async () => {
  const missing = createDependencies();
  await assert.rejects(
    () => createStaff({ ...staffFields, account: { mode: 'existing', userId: 5 } }, missing.dependencies),
    ExistingAccountNotFoundError
  );

  const inactive = createDependencies({ existingUser: { userId: 5, status: 'Inactive', roleId: 2 } });
  await assert.rejects(
    () => createStaff({ ...staffFields, account: { mode: 'existing', userId: 5 } }, inactive.dependencies),
    AccountUnavailableError
  );

  const linked = createDependencies({
    existingUser: { userId: 5, email: 'existing@example.test', status: 'Active', roleId: 2 },
    existingStaff: { staffId: 1, userId: 5 }
  });
  await assert.rejects(
    () => createStaff({ ...staffFields, account: { mode: 'existing', userId: 5 } }, linked.dependencies),
    AccountAlreadyLinkedError
  );

  const duplicate = createDependencies({ createUserError: { name: 'SequelizeUniqueConstraintError' } });
  await assert.rejects(
    () => createStaff({
      ...staffFields,
      account: { mode: 'new', email: 'race@example.test', password: 'password8', role: 'Receptionist' }
    }, duplicate.dependencies),
    DuplicateEmailError
  );

  const persistenceFailure = createDependencies({ createStaffError: new Error('database failure') });
  let rolledBack = false;
  persistenceFailure.dependencies.models.sequelize.transaction = async (callback) => {
    try {
      return await callback({ LOCK: { UPDATE: 'UPDATE' } });
    } catch (error) {
      rolledBack = true;
      throw error;
    }
  };
  await assert.rejects(
    () => createStaff({
      ...staffFields,
      account: { mode: 'new', email: 'failure@example.test', password: 'password8', role: 'Receptionist' }
    }, persistenceFailure.dependencies),
    StaffCreationUnavailableError
  );
  assert.equal(rolledBack, true);
});

test('staff creation classifies phone and contact-email uniqueness conflicts without masking account conflicts', async () => {
  const phoneConflict = createDependencies({
    createStaffError: { name: 'SequelizeUniqueConstraintError', errors: [{ path: 'staff_phone_unique' }] }
  });
  await assert.rejects(
    () => createStaff({ ...staffFields, phone: '09123456789', account: { mode: 'none' } }, phoneConflict.dependencies),
    { code: 'STAFF_PHONE_ALREADY_EXISTS' }
  );

  const contactConflict = createDependencies({
    createStaffError: { name: 'SequelizeUniqueConstraintError', errors: [{ path: 'staff_contact_email_unique' }] }
  });
  await assert.rejects(
    () => createStaff({ ...staffFields, contactEmail: 'contact@example.test', account: { mode: 'new', email: 'new@example.test', password: 'password8', role: 'Trainer' } }, contactConflict.dependencies),
    { code: 'STAFF_CONTACT_EMAIL_ALREADY_EXISTS' }
  );
});

test('staff creation forbids creating or linking an Admin account', async () => {
  const newAdmin = createDependencies();
  await assert.rejects(
    () => createStaff({ ...staffFields, account: { mode: 'new', email: 'admin@example.test', password: 'password8', role: 'Admin' } }, newAdmin.dependencies),
    AdminProvisioningForbiddenError
  );

  const existingAdmin = createDependencies({ existingUser: { userId: 5, email: 'admin@example.test', status: 'Active', roleId: 1 } });
  existingAdmin.dependencies.models.Role.findByPk = async () => ({ roleId: 1, name: 'Admin' });
  await assert.rejects(
    () => createStaff({ ...staffFields, account: { mode: 'existing', userId: 5 } }, existingAdmin.dependencies),
    AdminProvisioningForbiddenError
  );
});

function readDependencies({ result, staff } = {}) {
  const calls = {};
  return {
    calls,
    dependencies: {
      models: {
        Staff: {
          async findAndCountAll(options) {
            calls.listOptions = options;
            return result || { count: 0, rows: [] };
          },
          async findByPk(staffId, options) {
            calls.findByPk = { staffId, options };
            return staff || null;
          }
        },
        User: {},
        Role: {}
      }
    }
  };
}

test('staff listing queries MySQL with safe eager loading, distinct counting, and default pagination', async () => {
  const { dependencies, calls } = readDependencies({
    result: {
      count: 2,
      rows: [
        { staffId: 1, ...staffFields, status: 'Active', user: null },
        {
          staffId: 2, ...staffFields, status: 'Active',
          user: { userId: 7, email: 'account@example.test', status: 'Active', role: { roleId: 1, name: 'Admin' } }
        }
      ]
    }
  });

  const result = await listStaff({ search: null, status: null, page: 1, limit: 10 }, dependencies);

  assert.deepEqual(result.pagination, { page: 1, limit: 10, total: 2, totalPages: 1 });
  assert.equal(result.staff[0].user, null);
  assert.deepEqual(result.staff[1].user, {
    userId: 7, email: 'account@example.test', status: 'Active', role: { roleId: 1, name: 'Admin' }
  });
  assert.equal(calls.listOptions.distinct, true);
  assert.equal(calls.listOptions.col, 'staff_id');
  assert.deepEqual(calls.listOptions.order, [['staffId', 'ASC']]);
  assert.equal(calls.listOptions.offset, 0);
  assert.equal(calls.listOptions.limit, 10);
  assert.equal(calls.listOptions.include[0].required, false);
  assert.equal(calls.listOptions.include[0].include[0].required, false);
});

test('staff listing combines literal search and status conditions in one database query', async () => {
  const { dependencies, calls } = readDependencies();
  await listStaff({ search: 'A%_\\B', status: 'Inactive', page: 2, limit: 20 }, dependencies);

  const where = calls.listOptions.where;
  assert.equal(calls.listOptions.offset, 20);
  assert.deepEqual(where[Op.and][0], { status: 'Inactive' });
  const fields = where[Op.and][1][Op.or];
  assert.equal(fields.length, 4);
  assert.deepEqual(fields[0], { fullName: { [Op.like]: '%A\\%\\_\\\\B%' } });
  assert.deepEqual(fields[1], { phone: { [Op.like]: '%A\\%\\_\\\\B%' } });
  assert.deepEqual(fields[2], { contactEmail: { [Op.like]: '%A\\%\\_\\\\B%' } });
  assert.deepEqual(fields[3], { position: { [Op.like]: '%A\\%\\_\\\\B%' } });
});

test('staff listing sends SQL metacharacters as escaped LIKE data, not query syntax', async () => {
  const { dependencies, calls } = readDependencies();
  const search = "%' OR 1=1 --";
  await listStaff({ search, status: null, page: 1, limit: 10 }, dependencies);

  const fields = calls.listOptions.where[Op.or];
  for (const field of fields) {
    const pattern = Object.values(field)[0][Op.like];
    assert.equal(pattern, "%\\%' OR 1=1 --%");
  }
});

test('staff listing returns empty results with zero total pages', async () => {
  const { dependencies } = readDependencies({ result: { count: 0, rows: [] } });
  const result = await listStaff({ search: null, status: 'Active', page: 1, limit: 10 }, dependencies);
  assert.deepEqual(result, {
    staff: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 }
  });
});

test('staff details and updates return safe data without changing a linked login email', async () => {
  const staff = {
    staffId: 5, ...staffFields, status: 'Active',
    user: { userId: 4, email: 'login@example.test', status: 'Active', role: { roleId: 2, name: 'Receptionist' } },
    async update(values) { Object.assign(this, values); }
  };
  const { dependencies, calls } = readDependencies({ staff });

  const detail = await getStaffById(5, dependencies);
  assert.equal(detail.user.email, 'login@example.test');
  assert.equal(calls.findByPk.options.include[0].required, false);

  const updated = await updateStaff(5, {
    fullName: 'Updated Name', phone: null, contactEmail: 'contact@example.test', position: null, hireDate: null,
    salaryType: 'hourly', baseSalary: '22.5'
  }, dependencies);
  assert.equal(updated.contactEmail, 'contact@example.test');
  assert.equal(updated.salaryType, 'hourly');
  assert.equal(updated.baseSalary, '22.50');
  assert.equal(updated.image, null);
  assert.equal(updated.user.email, 'login@example.test');
});

test('staff details and updates report missing records', async () => {
  const { dependencies } = readDependencies();
  await assert.rejects(() => getStaffById(99, dependencies), StaffNotFoundError);
  await assert.rejects(
    () => updateStaff(99, { fullName: 'Name', phone: null, contactEmail: null, position: null, hireDate: null }, dependencies),
    StaffNotFoundError
  );
});

test('staff updates classify contact uniqueness conflicts and preserve unrelated persistence failures', async () => {
  const phoneConflictStaff = {
    staffId: 5, ...staffFields, status: 'Active',
    async update() { throw { name: 'SequelizeUniqueConstraintError', errors: [{ path: 'staff_phone_unique' }] }; }
  };
  const phoneConflict = readDependencies({ staff: phoneConflictStaff });
  await assert.rejects(
    () => updateStaff(5, { ...staffWriteFields, phone: '09123456789' }, phoneConflict.dependencies),
    { code: 'STAFF_PHONE_ALREADY_EXISTS' }
  );

  const failureStaff = {
    staffId: 5, ...staffFields, status: 'Active',
    async update() { throw new Error('database unavailable'); }
  };
  const failure = readDependencies({ staff: failureStaff });
  await assert.rejects(
    () => updateStaff(5, staffWriteFields, failure.dependencies),
    StaffUpdateUnavailableError
  );
});

function roleChangeDependencies({
  staff = { staffId: 7, ...staffFields, status: 'Inactive', userId: 9 },
  targetUser = { userId: 9, email: 'target@example.test', status: 'Inactive', roleId: 2 },
  actingUser = { userId: 3, email: 'admin@example.test', status: 'Active', roleId: 1 },
  roles = [
    { roleId: 1, name: 'Admin' },
    { roleId: 2, name: 'Receptionist' },
    { roleId: 3, name: 'Trainer' },
    { roleId: 4, name: 'Accountant' }
  ],
  updateError
} = {}) {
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
    User: {
      async findAll(options) {
        calls.push(['users', options]);
        return [actingUser, targetUser].filter((user, index, records) =>
          user && records.findIndex((record) => record?.userId === user.userId) === index
        );
      }
    },
    Role: {
      async findAll(options) {
        calls.push(['roles', options]);
        return roles;
      }
    },
    Staff: {
      async findByPk(staffId, options) {
        calls.push(['preflight', { staffId, options }]);
        return staff;
      },
      async findAll(options) {
        calls.push(['staff', options]);
        return [staff];
      }
    }
  };
  targetUser.update = async (values, options) => {
    calls.push(['update', { values, options }]);
    if (updateError) throw updateError;
    Object.assign(targetUser, values);
  };
  return { calls, dependencies: { models }, get rolledBack() { return rolledBack; } };
}

test('staff role change locks User, Role, then Staff and updates only an ordinary account role', async () => {
  const dependencies = roleChangeDependencies();
  const updated = await changeStaffRole(7, 'Accountant', 3, dependencies.dependencies);

  assert.deepEqual(dependencies.calls.map(([name]) => name), ['preflight', 'users', 'roles', 'staff', 'update']);
  assert.equal(dependencies.calls[1][1].lock, 'UPDATE');
  assert.equal(dependencies.calls[2][1].lock, 'UPDATE');
  assert.equal(dependencies.calls[3][1].lock, 'UPDATE');
  assert.deepEqual(dependencies.calls[4][1].values, { roleId: 4 });
  assert.equal(updated.status, 'Inactive');
  assert.equal(updated.user.status, 'Inactive');
  assert.deepEqual(updated.user.role, { roleId: 4, name: 'Accountant' });
});

test('staff role change treats the current ordinary role as a successful no-op', async () => {
  const dependencies = roleChangeDependencies();
  const updated = await changeStaffRole(7, 'Receptionist', 3, dependencies.dependencies);

  assert.equal(dependencies.calls.some(([name]) => name === 'update'), false);
  assert.deepEqual(updated.user.role, { roleId: 2, name: 'Receptionist' });
});

test('staff role change enforces Admin protections, account linking, and self-change rules', async () => {
  await assert.rejects(
    () => changeStaffRole(7, 'Admin', 3, roleChangeDependencies().dependencies),
    AdminRoleChangeForbiddenError
  );

  const adminTarget = roleChangeDependencies({ targetUser: { userId: 9, email: 'admin@example.test', status: 'Active', roleId: 1 } });
  await assert.rejects(() => changeStaffRole(7, 'Trainer', 3, adminTarget.dependencies), AdminRoleChangeForbiddenError);

  const noAccount = roleChangeDependencies({ staff: { staffId: 7, ...staffFields, status: 'Active', userId: null } });
  await assert.rejects(() => changeStaffRole(7, 'Trainer', 3, noAccount.dependencies), StaffAccountRequiredError);

  const self = roleChangeDependencies({
    staff: { staffId: 7, ...staffFields, status: 'Active', userId: 3 },
    targetUser: { userId: 3, email: 'admin@example.test', status: 'Active', roleId: 1 }
  });
  await assert.rejects(() => changeStaffRole(7, 'Trainer', 3, self.dependencies), AdminRoleChangeForbiddenError);
});

test('staff role change reports missing staff and rolls back persistence failures', async () => {
  const missing = roleChangeDependencies({ staff: null });
  await assert.rejects(() => changeStaffRole(7, 'Trainer', 3, missing.dependencies), StaffNotFoundError);

  const failure = roleChangeDependencies({ updateError: new Error('database failure') });
  await assert.rejects(() => changeStaffRole(7, 'Trainer', 3, failure.dependencies), /Unable to change the staff role/);
  assert.equal(failure.rolledBack, true);
});

function statusChangeDependencies({
  staff = { staffId: 7, ...staffFields, status: 'Active', userId: 9 },
  targetUser = { userId: 9, email: 'ordinary@example.test', status: 'Active', roleId: 2, authVersion: 4 },
  actingUser = { userId: 3, email: 'admin@example.test', status: 'Active', roleId: 1, authVersion: 0 },
  staffUpdateError,
  sessionUpdateError
} = {}) {
  const calls = [];
  let rolledBack = false;
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const roles = [
    { roleId: 1, name: 'Admin' },
    { roleId: 2, name: 'Receptionist' },
    { roleId: 3, name: 'Trainer' },
    { roleId: 4, name: 'Accountant' }
  ];

  if (staff) {
    staff.update = async (values, options) => {
      calls.push(['staffUpdate', { values, options }]);
      if (staffUpdateError) throw staffUpdateError;
      Object.assign(staff, values);
    };
  }
  if (targetUser) {
    targetUser.update = async (values, options) => {
      calls.push(['userUpdate', { values, options }]);
      Object.assign(targetUser, values);
    };
  }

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
    User: {
      async findAll(options) {
        calls.push(['users', options]);
        return [actingUser, targetUser].filter((user, index, users) => user && users.findIndex((record) => record.userId === user.userId) === index);
      }
    },
    Role: { async findAll(options) { calls.push(['roles', options]); return roles; } },
    Staff: {
      async findByPk(staffId, options) { calls.push(['preflight', { staffId, options }]); return staff; },
      async findAll(options) { calls.push(['staff', options]); return staff ? [staff] : []; }
    },
    AuthSession: {
      async update(values, options) {
        calls.push(['sessionsUpdate', { values, options }]);
        if (sessionUpdateError) throw sessionUpdateError;
        return [2];
      }
    }
  };
  return { calls, dependencies: { models }, get rolledBack() { return rolledBack; } };
}

test('staff deactivation locks User, Role, Staff, then sessions and invalidates ordinary accounts', async () => {
  const fixture = statusChangeDependencies();
  const updated = await changeStaffStatus(7, 'Inactive', 3, fixture.dependencies);

  assert.deepEqual(fixture.calls.slice(0, 4).map(([name]) => name), ['preflight', 'users', 'roles', 'staff']);
  assert.equal(fixture.calls[1][1].lock, 'UPDATE');
  assert.equal(fixture.calls[2][1].lock, 'UPDATE');
  assert.equal(fixture.calls[3][1].lock, 'UPDATE');
  assert.deepEqual(fixture.calls[4][1].options.where, { userId: 9, revokedAt: null });
  assert.deepEqual(fixture.calls[5][1].values, { authVersion: 5 });
  assert.deepEqual(fixture.calls[6][1].values, { status: 'Inactive' });
  assert.equal(updated.status, 'Inactive');
  assert.equal(updated.user.status, 'Active');
  assert.equal(updated.user.authVersion, undefined);
  assert.equal(JSON.stringify(updated).includes('passwordHash'), false);
});

test('staff status changes preserve no-account records, old revoked sessions, and no-op state', async () => {
  const noAccount = statusChangeDependencies({ staff: { staffId: 7, ...staffFields, status: 'Active', userId: null } });
  const noAccountUpdated = await changeStaffStatus(7, 'Inactive', 3, noAccount.dependencies);
  assert.equal(noAccount.calls.some(([name]) => name === 'sessionsUpdate'), false);
  assert.equal(noAccount.calls.some(([name]) => name === 'userUpdate'), false);
  assert.equal(noAccountUpdated.user, null);

  const reactivation = statusChangeDependencies({ staff: { staffId: 7, ...staffFields, status: 'Inactive', userId: 9 } });
  await changeStaffStatus(7, 'Active', 3, reactivation.dependencies);
  assert.equal(reactivation.calls.some(([name]) => name === 'sessionsUpdate'), false);
  assert.equal(reactivation.calls.some(([name]) => name === 'userUpdate'), false);
  assert.deepEqual(reactivation.calls.at(-1)[1].values, { status: 'Active' });

  const noOp = statusChangeDependencies();
  await changeStaffStatus(7, 'Active', 3, noOp.dependencies);
  assert.equal(noOp.calls.some(([name]) => name.endsWith('Update')), false);
});

test('staff status changes reject protected targets and roll back failed invalidation', async () => {
  const missing = statusChangeDependencies({ staff: null });
  await assert.rejects(() => changeStaffStatus(7, 'Inactive', 3, missing.dependencies), StaffNotFoundError);

  const adminTarget = statusChangeDependencies({ targetUser: { userId: 9, email: 'admin@example.test', status: 'Active', roleId: 1, authVersion: 0 } });
  await assert.rejects(() => changeStaffStatus(7, 'Inactive', 3, adminTarget.dependencies), AdminRoleChangeForbiddenError);

  const self = statusChangeDependencies({
    staff: { staffId: 7, ...staffFields, status: 'Active', userId: 3 },
    targetUser: { userId: 3, email: 'admin@example.test', status: 'Active', roleId: 1, authVersion: 0 }
  });
  await assert.rejects(() => changeStaffStatus(7, 'Inactive', 3, self.dependencies), AdminRoleChangeForbiddenError);

  const failure = statusChangeDependencies({ sessionUpdateError: new Error('session failure') });
  await assert.rejects(() => changeStaffStatus(7, 'Inactive', 3, failure.dependencies), /Unable to change the staff status/);
  assert.equal(failure.rolledBack, true);
});

test('staff status changes return a status-specific 403 for forbidden actors', async () => {
  const nonAdmin = statusChangeDependencies({
    actingUser: { userId: 3, email: 'trainer@example.test', status: 'Active', roleId: 3, authVersion: 0 }
  });
  await assert.rejects(
    () => changeStaffStatus(7, 'Inactive', 3, nonAdmin.dependencies),
    (error) => error instanceof StaffStatusChangeForbiddenError &&
      error.status === 403 && error.code === 'STAFF_STATUS_CHANGE_FORBIDDEN'
  );

  const target = { staffId: 7, ...staffFields, status: 'Active', userId: 9 };
  const inactiveActor = statusChangeDependencies({ staff: target });
  inactiveActor.dependencies.models.Staff.findAll = async () => [
    target,
    { staffId: 8, ...staffFields, status: 'Inactive', userId: 3 }
  ];
  await assert.rejects(
    () => changeStaffStatus(7, 'Inactive', 3, inactiveActor.dependencies),
    { status: 403, code: 'STAFF_STATUS_CHANGE_FORBIDDEN' }
  );
  assert.equal(inactiveActor.rolledBack, true);
});
