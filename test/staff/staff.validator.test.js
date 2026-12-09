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

function validEmploymentFields(overrides = {}) {
  return {
    fullName: '  Aung San  ',
    phone: '09123456789',
    position: '  Trainer  ',
    hireDate: '2026-12-01',
    salaryType: 'monthly',
    baseSalary: '125000.5',
    ...overrides
  };
}

test('staff creation requires every employment field while retaining optional contact and account-none support', async () => {
  const created = await validate({ ...validEmploymentFields({ baseSalary: '0' }), account: { mode: 'none' } });
  assert.deepEqual(created, {
    fullName: 'Aung San', phone: '09123456789', contactEmail: null, position: 'Trainer',
    hireDate: '2026-12-01', salaryType: 'monthly', baseSalary: '0.00', account: { mode: 'none' }
  });

  const maximumSalary = await validate({
    ...validEmploymentFields({ fullName: 'ဒေါ်အောင်', baseSalary: '9999999999.99' }),
    contactEmail: ' STAFF@EXAMPLE.TEST ', account: { mode: 'none' }
  });
  assert.equal(maximumSalary.fullName, 'ဒေါ်အောင်');
  assert.equal(maximumSalary.contactEmail, 'staff@example.test');
  assert.equal(maximumSalary.baseSalary, '9999999999.99');

  for (const field of ['fullName', 'phone', 'position', 'hireDate', 'salaryType', 'baseSalary']) {
    const missing = validEmploymentFields();
    delete missing[field];
    await assert.rejects(() => validate({ ...missing, account: { mode: 'none' } }), { code: 'VALIDATION_ERROR' });
    await assert.rejects(() => validate({ ...validEmploymentFields({ [field]: null }), account: { mode: 'none' } }), { code: 'VALIDATION_ERROR' });
  }

  for (const field of ['fullName', 'phone', 'position', 'salaryType', 'baseSalary']) {
    await assert.rejects(() => validate({ ...validEmploymentFields({ [field]: '   ' }), account: { mode: 'none' } }), { code: 'VALIDATION_ERROR' });
  }

  for (const values of [
    { phone: '0912345678' }, { hireDate: '2026-02-29' }, { salaryType: 'weekly' },
    { baseSalary: '1.001' }, { baseSalary: '1,000.00' }
  ]) {
    await assert.rejects(() => validate({ ...validEmploymentFields(values), account: { mode: 'none' } }), { code: 'VALIDATION_ERROR' });
  }
});

test('staff replacement rejects omitted employment fields and can correct an incomplete record', async () => {
  await assert.rejects(() => validateUpdate({ fullName: 'Previously Incomplete' }), { code: 'VALIDATION_ERROR' });
  const corrected = await validateUpdate(validEmploymentFields({ fullName: 'Corrected Staff' }));
  assert.deepEqual(corrected, {
    fullName: 'Corrected Staff', phone: '09123456789', contactEmail: null, position: 'Trainer',
    hireDate: '2026-12-01', salaryType: 'monthly', baseSalary: '125000.50'
  });
});

test('staff validation accepts all supported account modes and normalizes email fields', async () => {
  const noAccount = await validate({ ...validEmploymentFields({ fullName: '  John Smith  ' }), account: { mode: 'none' } });
  assert.deepEqual(noAccount, {
    fullName: 'John Smith', phone: '09123456789', contactEmail: null, position: 'Trainer', hireDate: '2026-12-01',
    salaryType: 'monthly', baseSalary: '125000.50',
    account: { mode: 'none' }
  });

  const newAccount = await validate({
    ...validEmploymentFields({ fullName: 'John Smith', contactEmail: ' JOHN@EXAMPLE.TEST ' }),
    account: { mode: 'new', email: ' NEW@EXAMPLE.TEST ', password: 'password8', role: 'Trainer' }
  });
  assert.deepEqual(newAccount.account, {
    mode: 'new', email: 'new@example.test', password: 'password8', role: 'Trainer'
  });
  assert.equal(newAccount.contactEmail, 'john@example.test');

  const existingAccount = await validate({
    ...validEmploymentFields({ fullName: 'John Smith' }), account: { mode: 'existing', userId: 5 }
  });
  assert.deepEqual(existingAccount.account, { mode: 'existing', userId: 5 });
});

test('staff validation accepts only nullable Myanmar-format phone strings', async () => {
  const created = await validate({
    ...validEmploymentFields({ fullName: 'Phone Staff', phone: '09987654321' }), account: { mode: 'none' }
  });
  assert.equal(created.phone, '09987654321');

  const updated = await validateUpdate(validEmploymentFields({ fullName: 'Phone Staff', phone: '09123456789' }));
  assert.equal(updated.phone, '09123456789');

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
      () => validate({ ...validEmploymentFields({ fullName: 'Phone Staff', phone }), account: { mode: 'none' } }),
      { code: 'VALIDATION_ERROR' }
    );
    await assert.rejects(
      () => validateUpdate(validEmploymentFields({ fullName: 'Phone Staff', phone })),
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
    const staff = await validate({ ...validEmploymentFields({ fullName: 'Salary Staff', salaryType, baseSalary }), account: { mode: 'none' } });
    assert.equal(staff.salaryType, salaryType);
    assert.match(staff.baseSalary, /^\d+\.\d{2}$/);
  }

  assert.deepEqual(await validateUpdate({
    ...validEmploymentFields({ fullName: 'Updated Staff', salaryType: 'hourly', baseSalary: '2.5' })
  }), {
    fullName: 'Updated Staff', phone: '09123456789', contactEmail: null, position: 'Trainer', hireDate: '2026-12-01',
    salaryType: 'hourly', baseSalary: '2.50'
  });
});

test('staff validation rejects invalid staff data, unsupported fields, and conflicting account fields', async () => {
  const invalidBodies = [
    { ...validEmploymentFields({ fullName: '' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', phone: 'not-a-phone!' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', contactEmail: 'invalid' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', hireDate: '2026-02-29' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', hireDate: '2999-01-01' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John' }), status: 'Inactive', account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John' }), account: { mode: 'other' } },
    { ...validEmploymentFields({ fullName: 'John' }), account: { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Owner' } },
    { ...validEmploymentFields({ fullName: 'John' }), account: { mode: 'new', email: 'a@example.test', password: 'password8', role: 'Admin', userId: 2 } },
    { ...validEmploymentFields({ fullName: 'John' }), account: { mode: 'existing', userId: 2, email: 'a@example.test' } },
    { ...validEmploymentFields({ fullName: 'John' }), account: { mode: 'existing', userId: 0 } },
    { ...validEmploymentFields({ fullName: 'John', salaryType: 'weekly', baseSalary: '1.00' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: '-1.00' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: '1.001' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: '10000000000.00' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: '1e3' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: undefined }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', salaryType: undefined }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', salaryType: null }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John', baseSalary: null }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'John' }), image: 'not-allowed.png', account: { mode: 'none' } }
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

test('staff update validation requires full employment fields and rejects protected fields', async () => {
  assert.deepEqual(await validateUpdate({
    ...validEmploymentFields({ fullName: 'Updated Name', contactEmail: ' CONTACT@EXAMPLE.TEST ', salaryType: 'daily', baseSalary: '300' })
  }), {
    fullName: 'Updated Name', phone: '09123456789', contactEmail: 'contact@example.test',
    position: 'Trainer', hireDate: '2026-12-01', salaryType: 'daily', baseSalary: '300.00'
  });

  for (const body of [
    {}, { ...validEmploymentFields({ fullName: '' }) }, { ...validEmploymentFields({ fullName: 'Name' }), status: 'Inactive' },
    { ...validEmploymentFields({ fullName: 'Name' }), userId: 1 }, { ...validEmploymentFields({ fullName: 'Name' }), account: { mode: 'none' } },
    { ...validEmploymentFields({ fullName: 'Name' }), role: 'Admin' }, { ...validEmploymentFields({ fullName: 'Name' }), passwordHash: 'hash' },
    { ...validEmploymentFields({ fullName: 'Name', salaryType: null, baseSalary: '1.00' }) },
    { ...validEmploymentFields({ fullName: 'Name', salaryType: 'hourly', baseSalary: null }) },
    { ...validEmploymentFields({ fullName: 'Name', salaryType: null }) },
    { ...validEmploymentFields({ fullName: 'Name', baseSalary: null }) },
    { ...validEmploymentFields({ fullName: 'Name' }), image: 'not-allowed.png' }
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
