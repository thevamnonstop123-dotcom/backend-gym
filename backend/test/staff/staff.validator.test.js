'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  validateCreateStaff,
  validateChangeStaffRole,
  validateAssignStaffAccount,
  validateListStaff,
  validateStaffId,
  validateStaffStatus,
  validateUpdateStaff
} = require('../../src/validators/staff.validator');

function validate(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    validateCreateStaff(req, {}, (error) => error ? reject(error) : resolve(req.validated.body));
  });
}

function validateQuery(query) {
  return new Promise((resolve, reject) => {
    const req = { query };
    validateListStaff(req, {}, (error) => error ? reject(error) : resolve(req.validated.query));
  });
}

function validateId(staffId) {
  return new Promise((resolve, reject) => {
    const req = { params: { staffId } };
    validateStaffId(req, {}, (error) => error ? reject(error) : resolve(req.validated.params.staffId));
  });
}

function validateUpdate(body) {
  return new Promise((resolve, reject) => {
    const req = { body };
    validateUpdateStaff(req, {}, (error) => error ? reject(error) : resolve(req.validated.body));
  });
}

function validateRoleChange(staffId, body) {
  return new Promise((resolve, reject) => {
    const req = { params: { staffId }, body };
    validateStaffId(req, {}, (idError) => {
      if (idError) {
        reject(idError);
        return;
      }
      validateChangeStaffRole(req, {}, (bodyError) => bodyError ? reject(bodyError) : resolve(req.validated));
    });
  });
}

function validateStatusChange(staffId, body) {
  return new Promise((resolve, reject) => {
    const req = { params: { staffId }, body };
    validateStaffId(req, {}, (idError) => {
      if (idError) {
        reject(idError);
        return;
      }
      validateStaffStatus(req, {}, (bodyError) => bodyError ? reject(bodyError) : resolve(req.validated));
    });
  });
}

function validateAccountAssignment(staffId, body) {
  return new Promise((resolve, reject) => {
    const req = { params: { staffId }, body };
    validateStaffId(req, {}, (idError) => {
      if (idError) {
        reject(idError);
        return;
      }
      validateAssignStaffAccount(req, {}, (bodyError) => bodyError ? reject(bodyError) : resolve(req.validated));
    });
  });
}

test('staff validation accepts all supported account modes and normalizes email fields', async () => {
  const noAccount = await validate({ fullName: '  John Smith  ', account: { mode: 'none' } });
  assert.deepEqual(noAccount, {
    fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null,
    salaryType: null, baseSalary: null,
    account: { mode: 'none' }
  });

  const newAccount = await validate({
    fullName: 'John Smith', phone: '09123456789', contactEmail: ' JOHN@EXAMPLE.TEST ',
    position: 'Trainer', hireDate: '2026-12-01',
    account: { mode: 'new', email: ' NEW@EXAMPLE.TEST ', password: 'password8', role: 'Trainer' }
  });
  assert.deepEqual(newAccount.account, {
    mode: 'new', email: 'new@example.test', password: 'password8', role: 'Trainer'
  });
  assert.equal(newAccount.contactEmail, 'john@example.test');

  const existingAccount = await validate({
    fullName: 'John Smith', account: { mode: 'existing', userId: 5 }
  });
  assert.deepEqual(existingAccount.account, { mode: 'existing', userId: 5 });
});

test('staff validation accepts only nullable Myanmar-format phone strings', async () => {
  const created = await validate({
    fullName: 'Phone Staff', phone: '09987654321', account: { mode: 'none' }
  });
  assert.equal(created.phone, '09987654321');

  const updated = await validateUpdate({ fullName: 'Phone Staff', phone: '09123456789' });
  assert.equal(updated.phone, '09123456789');

  const nullable = await validateUpdate({ fullName: 'Phone Staff', phone: null });
  assert.equal(nullable.phone, null);

  for (const phone of [
    9123456789,
    '91234567890',
    '08123456789',
    '0912345678',
    '091234567890',
    '09 123456789',
    '09-123456789',
    '+959123456789',
    '09abcdefgh9',
    '၀၉၁၂၃၄၅၆၇၈၉'
  ]) {
    await assert.rejects(
      () => validate({ fullName: 'Phone Staff', phone, account: { mode: 'none' } }),
      { code: 'VALIDATION_ERROR' }
    );
    await assert.rejects(
      () => validateUpdate({ fullName: 'Phone Staff', phone }),
      { code: 'VALIDATION_ERROR' }
    );
  }
});

test('staff validation accepts paired salary values as normalized decimal strings', async () => {
  for (const [salaryType, baseSalary] of [
    ['monthly', '125000.5'],
    ['daily', '500.00'],
    ['hourly', '15']
  ]) {
    const staff = await validate({ fullName: 'Salary Staff', salaryType, baseSalary, account: { mode: 'none' } });
    assert.equal(staff.salaryType, salaryType);
    assert.match(staff.baseSalary, /^\d+\.\d{2}$/);
  }

  assert.deepEqual(await validateUpdate({ fullName: 'Updated Staff' }), {
    fullName: 'Updated Staff', phone: null, contactEmail: null, position: null, hireDate: null,
    salaryType: null, baseSalary: null
  });
  assert.deepEqual(await validateUpdate({
    fullName: 'Updated Staff', salaryType: 'hourly', baseSalary: '2.5'
  }), {
    fullName: 'Updated Staff', phone: null, contactEmail: null, position: null, hireDate: null,
    salaryType: 'hourly', baseSalary: '2.50'
  });
});

test('staff validation rejects invalid staff data, unsupported fields, and conflicting account fields', async () => {
  const invalidBodies = [
    { fullName: '', account: { mode: 'none' } },
    { fullName: 'John', phone: 'not-a-phone!', account: { mode: 'none' } },
    { fullName: 'John', contactEmail: 'invalid', account: { mode: 'none' } },
    { fullName: 'John', hireDate: '2026-02-29', account: { mode: 'none' } },
    { fullName: 'John', hireDate: '2999-01-01', account: { mode: 'none' } },
    { fullName: 'John', status: 'Inactive', account: { mode: 'none' } },
    { fullName: 'John', account: { mode: 'other' } },
    { fullName: 'John', account: { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Owner' } },
    { fullName: 'John', account: { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Admin', userId: 2 } },
    { fullName: 'John', account: { mode: 'existing', userId: 2, email: 'a@example.test' } },
    { fullName: 'John', account: { mode: 'existing', userId: 0 } },
    { fullName: 'John', salaryType: 'weekly', baseSalary: '1.00', account: { mode: 'none' } },
    { fullName: 'John', salaryType: 'monthly', baseSalary: '-1.00', account: { mode: 'none' } },
    { fullName: 'John', salaryType: 'monthly', baseSalary: '1.001', account: { mode: 'none' } },
    { fullName: 'John', salaryType: 'monthly', baseSalary: '10000000000.00', account: { mode: 'none' } },
    { fullName: 'John', salaryType: 'monthly', baseSalary: '1e3', account: { mode: 'none' } },
    { fullName: 'John', salaryType: 'monthly', account: { mode: 'none' } },
    { fullName: 'John', baseSalary: '1.00', account: { mode: 'none' } },
    { fullName: 'John', salaryType: null, account: { mode: 'none' } },
    { fullName: 'John', baseSalary: null, account: { mode: 'none' } },
    { fullName: 'John', image: 'not-allowed.png', account: { mode: 'none' } }
  ];

  for (const body of invalidBodies) {
    await assert.rejects(() => validate(body), { code: 'VALIDATION_ERROR' });
  }
});

test('staff listing validation normalizes supported query parameters and keeps literal wildcard text', async () => {
  assert.deepEqual(await validateQuery({}), { search: null, status: null, page: 1, limit: 10 });
  assert.deepEqual(await validateQuery({ search: '   ' }), { search: null, status: null, page: 1, limit: 10 });
  assert.deepEqual(await validateQuery({
    search: '  A%_\\B  ', status: 'Inactive', page: '2', limit: '100'
  }), { search: 'A%_\\B', status: 'Inactive', page: 2, limit: 100 });
});

test('staff listing validation rejects unsafe query parameters and staff IDs', async () => {
  for (const query of [
    { search: 5 }, { search: 'x'.repeat(101) }, { status: 'inactive' },
    { page: '0' }, { page: '-1' }, { page: '1.5' }, { page: '9007199254740992' },
    { page: '9007199254740991', limit: '2' },
    { limit: '0' }, { limit: '101' }, { limit: '1.5' }, { extra: 'value' }
  ]) {
    await assert.rejects(() => validateQuery(query), { code: 'VALIDATION_ERROR' });
  }

  for (const staffId of ['0', '-1', '1.5', '9007199254740992', '4294967296']) {
    await assert.rejects(() => validateId(staffId), { code: 'VALIDATION_ERROR' });
  }
  assert.equal(await validateId('4294967295'), 4294967295);
});

test('staff validation rejects nested, array, and privileged-property injection attempts', async () => {
  const prototypePayload = JSON.parse('{"fullName":"Name","account":{"mode":"none"},"__proto__":{"status":"Inactive"}}');
  for (const body of [
    { fullName: ['Name'], account: { mode: 'none' } },
    { fullName: { value: 'Name' }, account: { mode: 'none' } },
    { fullName: 'Name', account: ['none'] },
    { fullName: 'Name', account: { mode: 'existing', userId: '7' } },
    prototypePayload
  ]) {
    await assert.rejects(() => validate(body), { code: 'VALIDATION_ERROR' });
  }

  for (const query of [{ search: ['Name'] }, { page: ['1'] }, { limit: { value: '10' } }]) {
    await assert.rejects(() => validateQuery(query), { code: 'VALIDATION_ERROR' });
  }
});

test('staff update validation requires full name, clears omitted optional values, and rejects protected fields', async () => {
  assert.deepEqual(await validateUpdate({ fullName: '  Updated Name ' }), {
    fullName: 'Updated Name', phone: null, contactEmail: null, position: null, hireDate: null,
    salaryType: null, baseSalary: null
  });
  assert.deepEqual(await validateUpdate({
    fullName: 'Updated Name', phone: '09123456789', contactEmail: ' CONTACT@EXAMPLE.TEST ',
    position: 'Trainer', hireDate: '2026-12-01', salaryType: 'daily', baseSalary: '300'
  }), {
    fullName: 'Updated Name', phone: '09123456789', contactEmail: 'contact@example.test',
    position: 'Trainer', hireDate: '2026-12-01', salaryType: 'daily', baseSalary: '300.00'
  });

  for (const body of [
    {}, { fullName: '' }, { fullName: 'Name', status: 'Inactive' },
    { fullName: 'Name', userId: 1 }, { fullName: 'Name', account: { mode: 'none' } },
    { fullName: 'Name', role: 'Admin' }, { fullName: 'Name', passwordHash: 'hash' },
    { fullName: 'Name', salaryType: null, baseSalary: '1.00' },
    { fullName: 'Name', salaryType: 'hourly', baseSalary: null },
    { fullName: 'Name', salaryType: null },
    { fullName: 'Name', baseSalary: null },
    { fullName: 'Name', image: 'not-allowed.png' }
  ]) {
    await assert.rejects(() => validateUpdate(body), { code: 'VALIDATION_ERROR' });
  }
});

test('staff role-change validation accepts only API-assignable roles', async () => {
  assert.deepEqual(await validateRoleChange('7', { role: 'Accountant' }), {
    params: { staffId: 7 }, body: { role: 'Accountant' }
  });

  for (const body of [{}, { role: 'Owner' }, { role: 'Trainer', status: 'Active' }]) {
    await assert.rejects(() => validateRoleChange('7', body), { code: 'VALIDATION_ERROR' });
  }
  await assert.rejects(
    () => validateRoleChange('7', { role: 'Admin' }),
    { status: 403, code: 'ADMIN_ROLE_CHANGE_FORBIDDEN' }
  );
});

test('staff status validation accepts exact statuses and rejects unsupported bodies', async () => {
  assert.deepEqual(await validateStatusChange('7', { status: 'Active' }), {
    params: { staffId: 7 }, body: { status: 'Active' }
  });
  assert.deepEqual(await validateStatusChange('7', { status: 'Inactive' }), {
    params: { staffId: 7 }, body: { status: 'Inactive' }
  });

  for (const body of [{}, { status: 'active' }, { status: 'Inactive', userId: 5 }, [], null]) {
    await assert.rejects(() => validateStatusChange('7', body), { code: 'VALIDATION_ERROR' });
  }
});

test('staff account-assignment validation accepts exact mode shapes and rejects unsupported fields', async () => {
  assert.deepEqual(await validateAccountAssignment('7', {
    mode: 'new', email: ' NEW@EXAMPLE.TEST ', password: 'password8', role: 'Trainer'
  }), {
    params: { staffId: 7 },
    body: { mode: 'new', email: 'new@example.test', password: 'password8', role: 'Trainer' }
  });
  assert.deepEqual(await validateAccountAssignment('7', { mode: 'existing', userId: 9 }), {
    params: { staffId: 7 }, body: { mode: 'existing', userId: 9 }
  });

  for (const body of [
    null,
    {},
    { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Trainer', status: 'Active' },
    { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Admin' },
    { mode: 'existing', userId: 9, role: 'Trainer' },
    { mode: 'existing', userId: 0 }
  ]) {
    await assert.rejects(() => validateAccountAssignment('7', body));
  }
});

test('staff account-assignment validation rejects mode none with a clear error', async () => {
  await assert.rejects(
    () => validateAccountAssignment('7', { mode: 'none' }),
    (error) => error.status === 400 &&
      error.code === 'VALIDATION_ERROR' &&
      /must be new or existing/.test(error.message)
  );
});
