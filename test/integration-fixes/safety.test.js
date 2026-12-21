'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const equipment = require('../../src/services/equipment/equipment.service');
const expense = require('../../src/services/expense/expense.service');
const report = require('../../src/services/report/report.service');

function transactionHarness() {
  const tx = { LOCK: { UPDATE: 'UPDATE' } };
  const state = { committed: false, rolledBack: false };
  const sequelize = { async transaction(fn) { try { const result = await fn(tx); state.committed = true; return result; } catch (e) { state.rolledBack = true; throw e; } } };
  return { tx, state, sequelize };
}

test('equipment rejects unsafe bigint output instead of rounding it', async () => {
  const models = { Equipment: { async findAndCountAll() { return { count: 1, rows: [{ equipmentId: '9007199254740993' }] }; } } };
  await assert.rejects(equipment.listEquipment({ page: 1, limit: 10 }, { models }), equipment.EquipmentReadUnavailableError);
});

test('equipment create and reload use one transaction and roll back on reload failure', async () => {
  const { tx, state, sequelize } = transactionHarness();
  const models = { sequelize, Equipment: { async create(_values, options) { assert.equal(options.transaction, tx); return { async reload(options) { assert.equal(options.transaction, tx); throw Error('reload'); } }; } } };
  await assert.rejects(equipment.createEquipment({}, { models }), equipment.EquipmentCreateUnavailableError);
  assert.equal(state.rolledBack, true); assert.equal(state.committed, false);
});

test('expense create locks category and rolls back if reload fails', async () => {
  const { tx, state, sequelize } = transactionHarness();
  const models = { sequelize, ExpenseCategory: { async findByPk(_id, options) { assert.equal(options.transaction, tx); assert.equal(options.lock, 'UPDATE'); return { status: 'Active' }; } }, Expense: {
    async create(_values, options) { assert.equal(options.transaction, tx); return { expenseId: '1' }; },
    async findByPk(_id, options) { assert.equal(options.transaction, tx); throw Error('reload'); }
  } };
  await assert.rejects(expense.createExpense({ categoryId: 1 }, 1, { models }), expense.ExpenseWriteUnavailableError);
  assert.equal(state.rolledBack, true);
});

test('expense update locks expense and replacement category in the same transaction', async () => {
  const { tx, state, sequelize } = transactionHarness(); let reads = 0;
  const row = { expenseId: '1', categoryId: '1', recordedBy: 1, amount: '1.00', async update(_values, options) { assert.equal(options.transaction, tx); this.categoryId = '2'; } };
  const models = { sequelize, ExpenseCategory: { async findByPk(_id, options) { assert.equal(options.transaction, tx); assert.equal(options.lock, 'UPDATE'); return { status: 'Active' }; } }, Expense: {
    async findByPk(_id, options) { assert.equal(options.transaction, tx); if (reads++ === 0) assert.equal(options.lock, 'UPDATE'); return row; }
  } };
  const result = await expense.updateExpense(1, { categoryId: 2 }, { models });
  assert.equal(result.categoryId, 2); assert.equal(state.committed, true);
});

test('monthly report rejects unrepresentable cent totals rather than rounding', async () => {
  const models = { Payment: { async findOne() { return { total: '90071992547409.93' }; } }, Expense: { async findAll() { return []; } } };
  await assert.rejects(expense.getMonthlyReport({ month: '2026-12' }, { models }), expense.ExpenseReportUnavailableError);
});

test('payment report sums decimal groups exactly and preserves numeric shape', async () => {
  let calls = 0;
  const models = { Member: {}, Guest: {}, Payment: { async findAndCountAll() { return { rows: [], count: 0 }; }, async findAll() { return calls++ === 0 ? [{ paymentMethod: 'A', total: '0.10', count: '1' }, { paymentMethod: 'B', total: '0.20', count: '1' }] : []; } } };
  const result = await report.getPaymentReport({ from: '2026-12-01', to: '2026-12-31', status: 'paid', page: 1, limit: 10 }, { models });
  assert.equal(result.summary.totalAmount, 0.3); assert.equal(typeof result.summary.totalAmount, 'number');
});

test('category create rolls back when its new identifier cannot be represented', async () => {
  const category = require('../../src/services/expense/expense-category.service');
  const { tx, state, sequelize } = transactionHarness();
  const models = { sequelize, ExpenseCategory: { async create(_values, options) { assert.equal(options.transaction, tx); return { categoryId: '9007199254740993', name: 'X', status: 'Active' }; } } };
  await assert.rejects(category.createCategory({ name: 'X' }, { models }), category.ExpenseCategoryWriteUnavailableError);
  assert.equal(state.rolledBack, true);
});

test('payment report rejects unsafe bigint IDs without rounding', async () => {
  let calls = 0;
  const models = { Member: {}, Guest: {}, Payment: { async findAndCountAll() { return { rows: [{ paymentId: '9007199254740993' }], count: 1 }; }, async findAll() { calls++; return []; } } };
  await assert.rejects(report.getPaymentReport({ from: '2026-12-01', to: '2026-12-31', status: 'paid', page: 1, limit: 10 }, { models }), report.PaymentReportUnavailableError);
  assert.equal(calls, 2);
});

test('payment report limits totals to MMK and does not date paid rows from creation', async () => {
  const { Op } = require('sequelize');
  let captured;
  const models = { Member: {}, Guest: {}, Payment: {
    async findAndCountAll(options) { captured = options.where; return { rows: [], count: 0 }; },
    async findAll() { return []; }
  } };
  await report.getPaymentReport({ from: '2026-12-01', to: '2026-12-31', status: 'all', page: 1, limit: 10 }, { models });
  assert.deepEqual(captured[Op.and][0], { currency: 'MMK' });
  const branches = captured[Op.and][1][Op.or];
  assert.equal(branches[0].status, 'paid');
  assert.equal(branches[1].status[Op.ne], 'paid');
});
