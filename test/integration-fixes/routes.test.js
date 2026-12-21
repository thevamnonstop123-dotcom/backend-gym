'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '3306', DB_NAME: 'route_dev', TEST_DB_NAME: 'route_test', DB_USER: 'route_user', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const app = require('../../src/app');
const models = require('../../src/models');
const { createAccessToken } = require('../../src/utils/token');
const { getAuthConfig } = require('../../src/config/env');
const tokenFamily = randomUUID();

function request(server, method, path, token, body) {
  return new Promise((resolve, reject) => {
    const payload = body == null ? null : JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port: server.address().port, method, path, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}) } }, (res) => {
      let text = ''; res.on('data', (chunk) => { text += chunk; }); res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }));
    });
    req.on('error', reject); req.end(payload);
  });
}

test('all incoming routes enforce role access and retain normal envelopes', async (t) => {
  let role = 'Admin';
  const restore = [];
  const originalError = console.error; console.error = () => {}; t.after(() => { console.error = originalError; });
  function stub(object, key, replacement) { const old = object[key]; restore.push(() => { object[key] = old; }); object[key] = replacement; }
  t.after(() => { for (const undo of restore.reverse()) undo(); });
  stub(models.User, 'findByPk', async () => ({ userId: 41, email: 'example@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: role }, staff: null }));
  stub(models.AuthSession, 'findOne', async () => ({ sessionId: 1, userId: 41, tokenFamily, revokedAt: null, expiresAt: new Date(Date.now() + 60000) }));
  stub(models.sequelize, 'transaction', async (fn) => fn({ LOCK: { UPDATE: 'UPDATE' } }));
  const equipment = { equipmentId: '1', name: 'Bench', quantity: 1, conditionStatus: 'Good', async reload() {}, async update(v) { Object.assign(this, v); }, async destroy() {} };
  const category = { categoryId: '1', name: 'Rent', status: 'Active', async update(v) { Object.assign(this, v); }, async destroy() {} };
  const expense = { expenseId: '1', categoryId: '1', recordedBy: 41, expenseDate: '2026-12-01', amount: '1.00', description: 'Rent', expenseCategory: category, async update(v) { Object.assign(this, v); }, async destroy() {} };
  stub(models.Equipment, 'findAndCountAll', async () => ({ count: 1, rows: [equipment] }));
  stub(models.Equipment, 'findByPk', async () => equipment); stub(models.Equipment, 'create', async () => equipment);
  stub(models.ExpenseCategory, 'findAndCountAll', async () => ({ count: 1, rows: [category] }));
  stub(models.ExpenseCategory, 'findByPk', async () => category); stub(models.ExpenseCategory, 'create', async () => category); stub(models.ExpenseCategory, 'findAll', async () => []);
  stub(models.Expense, 'findAndCountAll', async () => ({ count: 1, rows: [expense] }));
  stub(models.Expense, 'findByPk', async () => expense); stub(models.Expense, 'create', async () => expense); stub(models.Expense, 'findAll', async () => []); stub(models.Expense, 'findOne', async () => ({ total: '1.00' })); stub(models.Expense, 'count', async () => 0);
  stub(models.Payment, 'count', async () => 0); stub(models.Payment, 'findOne', async () => ({ total: '0.00' })); stub(models.Payment, 'findAll', async () => []); stub(models.Payment, 'findAndCountAll', async () => ({ count: 0, rows: [] }));
  const server = await new Promise((resolve, reject) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); s.once('error', reject); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const token = createAccessToken({ userId: 41, authVersion: 0, tokenFamily }, getAuthConfig());
  const equipmentBody = { name: 'Bench', quantity: 1, conditionStatus: 'Good' };
  const categoryBody = { name: 'Rent', status: 'Active' };
  const expenseBody = { categoryId: 1, expenseDate: '2026-12-01', amount: '1.00', description: 'Rent' };
  const cases = [
    ['GET','/api/equipment',null,200,'equipment','read'], ['GET','/api/equipment/1',null,200,'equipment','read'], ['POST','/api/equipment',equipmentBody,201,'equipment','write'], ['PUT','/api/equipment/1',equipmentBody,200,'equipment','write'], ['DELETE','/api/equipment/1',null,204,null,'write'],
    ['GET','/api/expense-categories',null,200,'categories','finance'], ['POST','/api/expense-categories',categoryBody,201,'category','finance'], ['PUT','/api/expense-categories/1',categoryBody,200,'category','finance'], ['DELETE','/api/expense-categories/1',null,204,null,'finance'],
    ['GET','/api/expenses',null,200,'expenses','finance'], ['GET','/api/expenses/1',null,200,'expense','finance'], ['POST','/api/expenses',expenseBody,201,'expense','finance'], ['PUT','/api/expenses/1',expenseBody,200,'expense','finance'], ['DELETE','/api/expenses/1',null,204,null,'finance'], ['GET','/api/expenses/report?month=2026-12',null,200,'report','finance'],
    ['GET','/api/reports/financial?from=2026-12-01&to=2026-12-31',null,200,'report','finance'], ['GET','/api/reports/payments?from=2026-12-01&to=2026-12-31',null,200,'payments','finance']
  ];
  for (const [method, path, body, status, key, access] of cases) {
    assert.equal((await request(server, method, path, null, body)).status, 401, `${method} ${path} anonymous`);
    for (const current of ['Admin','Receptionist','Trainer','Accountant']) {
      role = current;
      const allowed = current === 'Admin' || (access === 'read' && ['Receptionist','Trainer'].includes(current)) || (access === 'finance' && current === 'Accountant');
      const result = await request(server, method, path, token, body);
      assert.equal(result.status, allowed ? status : 403, `${method} ${path} ${current}`);
      if (allowed && key) {
        const data = result.body.data;
        assert.ok(Object.hasOwn(data, key), `${method} ${path} ${key}`);
        if (['equipment', 'expenses', 'categories', 'payments'].includes(key) && Array.isArray(data[key])) {
          assert.deepEqual(Object.keys(data.pagination).sort(), ['limit', 'page', 'total', 'totalPages']);
          for (const value of Object.values(data.pagination)) assert.equal(typeof value, 'number');
        }
        if (key === 'equipment' && !Array.isArray(data.equipment)) assert.equal(typeof data.equipment.equipmentId, 'number');
        if (key === 'category') assert.equal(typeof data.category.categoryId, 'number');
        if (key === 'expense') { assert.equal(typeof data.expense.expenseId, 'number'); assert.equal(typeof data.expense.amount, 'number'); }
        if (key === 'report') { assert.equal(typeof data.report.totalIncome, 'number'); assert.equal(typeof data.report.totalExpenses, 'number'); assert.equal(typeof data.report.netProfit, 'number'); }
        if (key === 'payments') { assert.equal(typeof data.summary.totalAmount, 'number'); assert.ok(Array.isArray(data.availableMethods)); }
      }
      if (allowed && status === 204) assert.equal(result.body, null);
    }
  }
});
