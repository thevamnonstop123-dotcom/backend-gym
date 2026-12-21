'use strict';

const { Op, col, fn, where: sqlWhere } = require('sequelize');
const { safeId, toCents, fromCents } = require('../../utils/numeric-contract');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

function safeError(status, code, message) {
  return class extends Error {
    constructor() {
      super(message);
      this.status = status;
      this.code = code;
      markSafeApplicationError(this);
    }
  };
}

const ExpenseNotFoundError = safeError(404, 'EXPENSE_NOT_FOUND', 'The expense record was not found.');
// EXP-02: an expense must belong to an existing category.
const InvalidExpenseCategoryError = safeError(400, 'INVALID_EXPENSE_CATEGORY', 'Choose an existing, active expense category.');
const ExpenseReadUnavailableError = safeError(500, 'EXPENSE_READ_UNAVAILABLE', 'Unable to retrieve expenses. Please try again later.');
const ExpenseWriteUnavailableError = safeError(500, 'EXPENSE_WRITE_UNAVAILABLE', 'Unable to save the expense. Please try again later.');
const ExpenseDeleteUnavailableError = safeError(500, 'EXPENSE_DELETE_UNAVAILABLE', 'Unable to delete the expense. Please try again later.');
const ExpenseReportUnavailableError = safeError(500, 'EXPENSE_REPORT_UNAVAILABLE', 'Unable to build the financial report. Please try again later.');

const KNOWN_ERRORS = [ExpenseNotFoundError, InvalidExpenseCategoryError];

function getDependencies(overrides) {
  return { models: overrides.models || require('../../models') };
}

function isKnown(error) {
  return KNOWN_ERRORS.some((ErrorClass) => error instanceof ErrorClass);
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function categoryInclude(models) {
  return [{ model: models.ExpenseCategory, as: 'expenseCategory', attributes: ['categoryId', 'name'] }];
}

function safeExpense(expense) {
  return {
    expenseId: safeId(expense.expenseId),
    categoryId: safeId(expense.categoryId),
    categoryName: expense.expenseCategory?.name ?? null,
    recordedBy: safeId(expense.recordedBy),
    expenseDate: expense.expenseDate,
    amount: Number(expense.amount),
    description: expense.description,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt
  };
}

function buildListWhere({ search, categoryId, from, to }) {
  const conditions = [];
  if (categoryId) {
    conditions.push({ categoryId });
  }
  if (from) {
    conditions.push({ expenseDate: { [Op.gte]: from } });
  }
  if (to) {
    conditions.push({ expenseDate: { [Op.lte]: to } });
  }
  if (search) {
    conditions.push({ description: { [Op.like]: `%${escapeLikePattern(search)}%` } });
  }
  return conditions.length === 0 ? undefined : { [Op.and]: conditions };
}

async function assertUsableCategory(models, categoryId, transaction) {
  const category = await models.ExpenseCategory.findByPk(categoryId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!category || category.status !== 'Active') {
    throw new InvalidExpenseCategoryError();
  }
}

async function loadExpense(models, expenseId, transaction) {
  return models.Expense.findByPk(expenseId, { include: categoryInclude(models), ...(transaction ? { transaction } : {}) });
}

async function listExpenses(query, overrides = {}) {
  const { models } = getDependencies(overrides);
  const where = buildListWhere(query);

  try {
    const result = await models.Expense.findAndCountAll({
      where,
      include: categoryInclude(models),
      order: [['expenseDate', 'DESC'], ['expenseId', 'DESC']],
      limit: query.limit,
      offset: (query.page - 1) * query.limit
    });
    const totals = await models.Expense.findOne({
      attributes: [[fn('COALESCE', fn('SUM', col('amount')), 0), 'total']],
      where,
      raw: true
    });

    return {
      expenses: result.rows.map(safeExpense),
      summary: { totalAmount: fromCents(toCents(totals?.total)) },
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.count,
        totalPages: result.count === 0 ? 0 : Math.ceil(result.count / query.limit)
      }
    };
  } catch (_error) {
    throw new ExpenseReadUnavailableError();
  }
}

async function getExpenseById(expenseId, overrides = {}) {
  const { models } = getDependencies(overrides);

  let expense;
  try {
    expense = await loadExpense(models, expenseId);
  } catch (_error) {
    throw new ExpenseReadUnavailableError();
  }
  if (!expense) {
    throw new ExpenseNotFoundError();
  }
  try {
    return safeExpense(expense);
  } catch (_error) {
    throw new ExpenseReadUnavailableError();
  }
}

async function createExpense(values, recordedBy, overrides = {}) {
  const { models } = getDependencies(overrides);

  try {
    return await models.sequelize.transaction(async (transaction) => {
      await assertUsableCategory(models, values.categoryId, transaction);
      const created = await models.Expense.create({ ...values, recordedBy }, { transaction });
      return safeExpense(await loadExpense(models, created.expenseId, transaction));
    });
  } catch (error) {
    if (isKnown(error)) {
      throw error;
    }
    if (error?.name === 'SequelizeForeignKeyConstraintError') {
      throw new InvalidExpenseCategoryError();
    }
    throw new ExpenseWriteUnavailableError();
  }
}

async function updateExpense(expenseId, values, overrides = {}) {
  const { models } = getDependencies(overrides);

  try {
    return await models.sequelize.transaction(async (transaction) => {
      const expense = await models.Expense.findByPk(expenseId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!expense) throw new ExpenseNotFoundError();
      // An old expense may keep a category that was later made Inactive.
      if (String(expense.categoryId) !== String(values.categoryId)) {
        await assertUsableCategory(models, values.categoryId, transaction);
      }
      await expense.update({ ...values, updatedAt: new Date() }, { transaction });
      return safeExpense(await loadExpense(models, expense.expenseId, transaction));
    });
  } catch (error) {
    if (isKnown(error)) {
      throw error;
    }
    if (error?.name === 'SequelizeForeignKeyConstraintError') {
      throw new InvalidExpenseCategoryError();
    }
    throw new ExpenseWriteUnavailableError();
  }
}

async function deleteExpense(expenseId, overrides = {}) {
  const { models } = getDependencies(overrides);

  try {
    const expense = await models.Expense.findByPk(expenseId);
    if (!expense) {
      throw new ExpenseNotFoundError();
    }
    await expense.destroy();
  } catch (error) {
    if (error instanceof ExpenseNotFoundError) {
      throw error;
    }
    throw new ExpenseDeleteUnavailableError();
  }
}

function monthRange(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/**
 * EXP-03 / EXP-04: income comes only from the payments table (paid payments,
 * each counted once, by the day it was paid). A 20,000 part-payment on a 50,000
 * subscription therefore adds 20,000 of income, never 50,000 or 70,000.
 * Net profit = total income - total expenses.
 */
async function getMonthlyReport({ month }, overrides = {}) {
  const { models } = getDependencies(overrides);
  const { from, to } = monthRange(month);

  try {
    const income = await models.Payment.findOne({
      attributes: [[fn('COALESCE', fn('SUM', col('amount')), 0), 'total']],
      where: {
        status: 'paid',
        currency: 'MMK',
        [Op.and]: [sqlWhere(fn('DATE', col('paid_at')), { [Op.between]: [from, to] })]
      },
      raw: true
    });

    const grouped = await models.Expense.findAll({
      attributes: ['categoryId', [fn('SUM', col('amount')), 'total'], [fn('COUNT', col('expense_id')), 'count']],
      where: { expenseDate: { [Op.between]: [from, to] } },
      group: ['category_id'],
      raw: true
    });

    const categories = grouped.length === 0
      ? []
      : await models.ExpenseCategory.findAll({
        where: { categoryId: grouped.map((row) => row.categoryId) },
        attributes: ['categoryId', 'name']
      });
    const names = new Map(categories.map((category) => [String(category.categoryId), category.name]));

    const byCategory = grouped
      .map((row) => ({
        categoryId: safeId(row.categoryId),
        categoryName: names.get(String(row.categoryId)) ?? 'Unknown',
        total: fromCents(toCents(row.total)),
        count: Number(row.count)
      }))
      .sort((a, b) => b.total - a.total || a.categoryName.localeCompare(b.categoryName));

    const incomeCents = toCents(income?.total);
    const expenseCents = grouped.reduce((sum, row) => sum + toCents(row.total), 0n);

    return {
      month,
      from,
      to,
      totalIncome: fromCents(incomeCents),
      totalExpenses: fromCents(expenseCents),
      netProfit: fromCents(incomeCents - expenseCents),
      expensesByCategory: byCategory
    };
  } catch (_error) {
    throw new ExpenseReportUnavailableError();
  }
}

module.exports = {
  ExpenseDeleteUnavailableError,
  ExpenseNotFoundError,
  ExpenseReadUnavailableError,
  ExpenseReportUnavailableError,
  ExpenseWriteUnavailableError,
  InvalidExpenseCategoryError,
  createExpense,
  deleteExpense,
  getExpenseById,
  getMonthlyReport,
  listExpenses,
  monthRange,
  updateExpense
};