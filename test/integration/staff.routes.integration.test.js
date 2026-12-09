'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_staff_route_test';
process.env.TEST_DB_NAME = 'otm_gym_staff_route_test_isolated';
process.env.DB_USER = 'staff_route_test_user';
process.env.DB_PASSWORD = 'staff-route-test-password';
process.env.JWT_SECRET = 'staff-route-test-signing-secret-that-is-longer-than-32-bytes';
process.env.JWT_ISSUER = 'otm-gym-staff-route-test';
process.env.JWT_AUDIENCE = 'otm-gym-staff-route-test-client';

const app = require('../../src/app');
const models = require('../../src/models');
const ROLES = require('../../src/constants/rbac/roles');
const { getAuthConfig } = require('../../src/config/env');
const { createAccessToken } = require('../../src/utils/token');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';

function request(server, { method = 'POST', path = '/api/staff', token, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request_ = http.request({
      host: '127.0.0.1', port: server.address().port, method, path,
      headers: {
        ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      }
    }, (response) => {
      let responseBody = '';
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, body: JSON.parse(responseBody) }));
    });
    request_.on('error', reject);
    request_.end(payload);
  });
}

function multipartRequest(server, { path: requestPath, token, files = [], fields = [] }) {
  return new Promise((resolve, reject) => {
    const boundary = 'otm-gym-test-boundary';
    const parts = [];
    for (const field of fields) parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n${field.value}\r\n`));
    for (const file of files) parts.push(Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${file.field}"; filename="ignored"\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`), file.buffer, Buffer.from('\r\n')]));
    const payload = Buffer.concat([...parts, Buffer.from(`--${boundary}--\r\n`)]);
    const req = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      method: 'POST',
      path: requestPath,
      headers: {
        'content-type': `multipart/form-data; boundary=${boundary}`,
        'content-length': payload.length,
        ...(token ? { authorization: `Bearer ${token}` } : {})
      }
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject); req.end(payload);
  });
}

test('staff creation route is Admin-only and executes its controller for an Admin', async (t) => {
  const original = {
    transaction: models.sequelize.transaction,
    userFindByPk: models.User.findByPk,
    userFindAll: models.User.findAll,
    userFindOne: models.User.findOne,
    userCreate: models.User.create,
    sessionFindOne: models.AuthSession.findOne,
    sessionUpdate: models.AuthSession.update,
    roleFindAll: models.Role.findAll,
    staffCreate: models.Staff.create,
    staffFindAll: models.Staff.findAll,
    staffFindAndCountAll: models.Staff.findAndCountAll,
    staffFindByPk: models.Staff.findByPk,
    consoleError: console.error
  };
  let currentRole = ROLES.ADMIN;
  models.sequelize.transaction = async (callback) => {
    const transaction = { LOCK: { UPDATE: 'UPDATE' }, finished: null, async commit() { this.finished = 'commit'; }, async rollback() { this.finished = 'rollback'; } };
    return callback ? callback(transaction) : transaction;
  };
  models.User.findByPk = async () => ({
    userId: 41, email: 'route-test@example.test', status: 'Active', authVersion: 0,
    role: { roleId: 1, name: currentRole }, staff: null
  });
  const targetUser = {
    userId: 9, email: 'target@example.test', status: 'Inactive', roleId: 2,
    async update(values) { Object.assign(this, values); }
  };
  models.User.findAll = async () => [
    { userId: 41, email: 'route-test@example.test', status: 'Active', roleId: 1 },
    targetUser
  ];
  models.User.findOne = async () => null;
  models.User.create = async (values) => ({ userId: 10, ...values });
  models.AuthSession.findOne = async () => ({
    sessionId: 1, userId: 41, tokenFamily, revokedAt: null, expiresAt: new Date(Date.now() + 60_000)
  });
  models.AuthSession.update = async () => [0];
  models.Staff.create = async (values) => ({ staffId: 7, ...values });
  models.Role.findAll = async () => [
    { roleId: 1, name: ROLES.ADMIN },
    { roleId: 2, name: ROLES.RECEPTIONIST },
    { roleId: 3, name: ROLES.TRAINER },
    { roleId: 4, name: ROLES.ACCOUNTANT }
  ];
  models.Staff.findAll = async () => [{
    staffId: 7, userId: 9, fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null, status: 'Inactive',
    async update(values) { Object.assign(this, values); }
  }];
  models.Staff.findAndCountAll = async () => ({
    count: 1,
    rows: [{ staffId: 7, fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null, status: 'Active', user: null }]
  });
  const imageStaff = {
    staffId: 7, fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null,
    salaryType: null, baseSalary: null, image: null, status: 'Active', user: null,
    async update(values) { Object.assign(this, values); }
  };
  models.Staff.findByPk = async (_staffId, options) => {
    if (options?.attributes?.includes('image')) return imageStaff;
    if (options?.attributes?.length === 2) return { staffId: 7, userId: 9 };
    return imageStaff;
  };
  console.error = () => {};

  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1');
    instance.once('listening', () => resolve(instance));
    instance.once('error', reject);
  });
  const accessToken = createAccessToken({ userId: 41, authVersion: 0, tokenFamily }, getAuthConfig());
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-route-images-'));
  const previousStorageDirectory = process.env.STAFF_IMAGE_STORAGE_DIR;
  const employment = {
    fullName: 'John Smith', phone: '09123456789', position: 'Trainer',
    hireDate: '2026-12-01', salaryType: 'monthly', baseSalary: '125000.00'
  };
  process.env.STAFF_IMAGE_STORAGE_DIR = storageDirectory;

  try {
    assert.equal((await request(server, { body: { fullName: 'John Smith', account: { mode: 'none' } } })).status, 401);
    assert.equal((await request(server, {
      method: 'PATCH', path: '/api/staff/7/role', body: { role: 'Accountant' }
    })).status, 401);
    assert.equal((await request(server, {
      method: 'PATCH', path: '/api/staff/7/status', body: { status: 'Inactive' }
    })).status, 401);

    currentRole = ROLES.RECEPTIONIST;
    assert.equal((await request(server, {
      token: accessToken, body: { fullName: 'John Smith', account: { mode: 'none' } }
    })).status, 403);
    assert.equal((await request(server, {
      method: 'PATCH', path: '/api/staff/7/role', token: accessToken, body: { role: 'Accountant' }
    })).status, 403);
    assert.equal((await request(server, {
      method: 'PATCH', path: '/api/staff/7/status', token: accessToken, body: { status: 'Inactive' }
    })).status, 403);

    currentRole = ROLES.ADMIN;
    const response = await request(server, {
      token: accessToken, body: { ...employment, account: { mode: 'none' } }
    });
    assert.equal(response.status, 201);
    assert.deepEqual(response.body.data.staff.user, null);
    assert.equal((await request(server, {
      token: accessToken,
      body: { ...employment, image: 'not-allowed.png', account: { mode: 'none' } }
    })).status, 400);

    await t.test('Staff image routes authenticate before multipart parsing and manage private images safely', async () => {
    const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#336699' } }).png().toBuffer();
    const oversizedUpload = Buffer.alloc((2 * 1024 * 1024) + 1);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', files: [{ field: 'image', buffer: oversizedUpload }] })).status, 401);
    currentRole = ROLES.RECEPTIONIST;
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: oversizedUpload }] })).status, 403);
    currentRole = ROLES.ADMIN;
    const upload = await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: image }] });
    assert.equal(upload.status, 200);
    const reference = JSON.parse(upload.body).data.staff.image;
    assert.match(reference, /^[0-9a-f-]+\.webp$/i);
    await fs.access(path.join(storageDirectory, reference));
    const retrieve = await new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: server.address().port, path: '/api/staff/7/image', headers: { authorization: `Bearer ${accessToken}` } }, (res) => { const chunks=[]; res.on('data', c=>chunks.push(c)); res.on('end',()=>resolve({ status:res.statusCode, headers:res.headers, body:Buffer.concat(chunks) })); }).on('error', reject));
    assert.equal(retrieve.status, 200); assert.equal(retrieve.headers['content-type'], 'image/webp'); assert.equal(retrieve.headers['cache-control'], 'private, no-store'); assert.equal(retrieve.headers['x-content-type-options'], 'nosniff');
    assert.equal((await multipartRequest(server, { path: '/api/staff/0/image', token: accessToken, files: [{ field: 'image', buffer: image }] })).status, 400);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken })).status, 400);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, fields: [{ name: 'x', value: '1' }] })).status, 400);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'wrong', buffer: image }] })).status, 400);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: image }, { field: 'image', buffer: image }] })).status, 400);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: oversizedUpload }] })).status, 413);
    assert.equal((await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: Buffer.from('bad') }] })).status, 415);
    const secondImage = await sharp({ create: { width: 9, height: 9, channels: 3, background: '#993366' } }).jpeg().toBuffer();
    const replacement = await multipartRequest(server, { path: '/api/staff/7/image', token: accessToken, files: [{ field: 'image', buffer: secondImage }] });
    assert.equal(replacement.status, 200);
    const replacementReference = JSON.parse(replacement.body).data.staff.image;
    assert.notEqual(replacementReference, reference);
    await assert.rejects(() => fs.access(path.join(storageDirectory, reference)));
    await fs.access(path.join(storageDirectory, replacementReference));
    const deleted = await request(server, { method: 'DELETE', path: '/api/staff/7/image', token: accessToken });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.staff.image, null);
    await assert.rejects(() => fs.access(path.join(storageDirectory, replacementReference)));
    assert.equal((await request(server, { method: 'DELETE', path: '/api/staff/7/image', token: accessToken })).status, 200);
    assert.equal((await request(server, { method: 'GET', path: '/api/staff/7/image', token: accessToken })).status, 404);
    const originalImageFindByPk = models.Staff.findByPk;
    models.Staff.findByPk = async () => null;
    assert.equal((await multipartRequest(server, { path: '/api/staff/999/image', token: accessToken, files: [{ field: 'image', buffer: image }] })).status, 404);
    models.Staff.findByPk = originalImageFindByPk;
    });

    const list = await request(server, { method: 'GET', token: accessToken });
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.data.pagination, { page: 1, limit: 10, total: 1, totalPages: 1 });

    const detail = await request(server, { method: 'GET', path: '/api/staff/7', token: accessToken });
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.staff.staffId, 7);

    const update = await request(server, {
      method: 'PUT', path: '/api/staff/7', token: accessToken, body: { fullName: 'Updated Name' }
    });
    assert.equal(update.status, 400);
    const correctedUpdate = await request(server, {
      method: 'PUT', path: '/api/staff/7', token: accessToken,
      body: { ...employment, fullName: 'Updated Name' }
    });
    assert.equal(correctedUpdate.status, 200);
    assert.equal(correctedUpdate.body.data.staff.fullName, 'Updated Name');
    assert.equal((await request(server, {
      method: 'PUT', path: '/api/staff/7', token: accessToken,
      body: { ...employment, fullName: 'Updated Name', image: 'not-allowed.png' }
    })).status, 400);

    const roleChange = await request(server, {
      method: 'PATCH', path: '/api/staff/7/role', token: accessToken, body: { role: 'Accountant' }
    });
    assert.equal(roleChange.status, 200);
    assert.equal(roleChange.body.data.staff.status, 'Inactive');
    assert.deepEqual(roleChange.body.data.staff.user, {
      userId: 9,
      email: 'target@example.test',
      status: 'Inactive',
      role: { roleId: 4, name: ROLES.ACCOUNTANT }
    });
    assert.equal(JSON.stringify(roleChange.body).includes('passwordHash'), false);

    const statusChange = await request(server, {
      method: 'PATCH', path: '/api/staff/7/status', token: accessToken, body: { status: 'Active' }
    });
    assert.equal(statusChange.status, 200);
    assert.equal(statusChange.body.data.staff.status, 'Active');
    assert.equal(JSON.stringify(statusChange.body).includes('passwordHash'), false);
    assert.equal((await request(server, {
      method: 'PATCH', path: '/api/staff/7/status', token: accessToken, body: { status: 'Unknown' }
    })).status, 400);

    models.Staff.findAll = async () => [{
      staffId: 7, userId: null, fullName: 'John Smith', phone: null, contactEmail: null, position: null, hireDate: null, status: 'Active',
      async update(values) { Object.assign(this, values); }
    }];
    const assignment = await request(server, {
      path: '/api/staff/7/account', token: accessToken,
      body: { mode: 'new', email: 'new-account@example.test', password: 'password8', role: 'Trainer' }
    });
    assert.equal(assignment.status, 200);
    assert.equal(assignment.body.data.staff.user.email, 'new-account@example.test');
    assert.equal(JSON.stringify(assignment.body).includes('passwordHash'), false);

    currentRole = ROLES.RECEPTIONIST;
    assert.equal((await request(server, { method: 'GET', token: accessToken })).status, 403);
  } finally {
    if (previousStorageDirectory === undefined) delete process.env.STAFF_IMAGE_STORAGE_DIR; else process.env.STAFF_IMAGE_STORAGE_DIR = previousStorageDirectory;
    await fs.rm(storageDirectory, { recursive: true, force: true });
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    models.sequelize.transaction = original.transaction;
    models.User.findByPk = original.userFindByPk;
    models.User.findAll = original.userFindAll;
    models.User.findOne = original.userFindOne;
    models.User.create = original.userCreate;
    models.AuthSession.findOne = original.sessionFindOne;
    models.AuthSession.update = original.sessionUpdate;
    models.Role.findAll = original.roleFindAll;
    models.Staff.create = original.staffCreate;
    models.Staff.findAll = original.staffFindAll;
    models.Staff.findAndCountAll = original.staffFindAndCountAll;
    models.Staff.findByPk = original.staffFindByPk;
    console.error = original.consoleError;
  }
});
