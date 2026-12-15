'use strict';

const { Op } = require('sequelize');
const { safeId } = require('../../utils/numeric-contract');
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

const ExpenseCategoryNotFoundError = safeError(404, 'EXPENSE_CATEGORY_NOT_FOUND', 'The expense category was not found.');
const ExpenseCategoryNameExistsError = safeError(409, 'EXPENSE_CATEGORY_NAME_EXISTS', 'An expense category with this name already exists.');
const ExpenseCategoryInUseError = safeError(
  409,
  'EXPENSE_CATEGORY_IN_USE',
  'This category already has expenses and cannot be deleted. Mark it Inactive instead.'
);
const ExpenseCategoryReadUnavailableError = safeError(500, 'EXPENSE_CATEGORY_READ_UNAVAILABLE', 'Unable to retrieve expense categories. Please try again later.');
const ExpenseCategoryWriteUnavailableError = safeError(500, 'EXPENSE_CATEGORY_WRITE_UNAVAILABLE', 'Unable to save the expense category. Please try again later.');
const ExpenseCategoryDeleteUnavailableError = safeError(500, 'EXPENSE_CATEGORY_DELETE_UNAVAILABLE', 'Unable to delete the expense category. Please try again later.');

const KNOWN_ERRORS = [ExpenseCategoryNotFoundError, ExpenseCategoryNameExistsError, ExpenseCategoryInUseError];

function getDependencies(overrides) {
  return { models: overrides.models || require('../../models') };
}

function isKnown(error) {
  return KNOWN_ERRORS.some((ErrorClass) => error instanceof ErrorClass);
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function safeCategory(category, expenseCount) {
  return {
    categoryId: safeId(category.categoryId),
    name: category.name,
    status: category.status,
    ...(expenseCount === undefined ? {} : { expenseCount })
  };
}

function buildWhere({ search, status }) {
  const conditions = [];
  if (status) {
    conditions.push({ status });
  }
  if (search) {
    conditions.push({ name: { [Op.like]: `%${escapeLikePattern(search)}%` } });
  }
  if (conditions.length === 0) {
    return undefined;
  }
  return conditions.length === 1 ? conditions[0] : { [Op.and]: conditions };
}

async function listCategories(query, overrides = {}) {
  const { ExpenseCategory, Expense } = getDependencies(overrides).models;

  try {
    const result = await ExpenseCategory.findAndCountAll({
      where: buildWhere(query),
      order: [['name', 'ASC']],
      limit: query.limit,
      offset: (query.page - 1) * query.limit
    });

    const counts = await Promise.all(
      result.rows.map((category) => Expense.count({ where: { categoryId: category.categoryId } }))
    );

    return {
      categories: result.rows.map((category, index) => safeCategory(category, counts[index])),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.count,
        totalPages: result.count === 0 ? 0 : Math.ceil(result.count / query.limit)
      }
    };
  } catch (_error) {
    throw new ExpenseCategoryReadUnavailableError();
  }
}

async function createCategory(values, overrides = {}) {
  const { ExpenseCategory, sequelize } = getDependencies(overrides).models;

  try {
    return await sequelize.transaction(async (transaction) => {
      const created = await ExpenseCategory.create(values, { transaction });
      return safeCategory(created, 0);
    });
  } catch (error) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      throw new ExpenseCategoryNameExistsError();
    }
    throw new ExpenseCategoryWriteUnavailableError();
  }
}

async function updateCategory(categoryId, values, overrides = {}) {
  const { ExpenseCategory } = getDependencies(overrides).models;

  try {
    const category = await ExpenseCategory.findByPk(categoryId);
    if (!category) {
      throw new ExpenseCategoryNotFoundError();
    }
    await category.update(values);
    return safeCategory(category);
  } catch (error) {
    if (isKnown(error)) {
      throw error;
    }
    if (error?.name === 'SequelizeUniqueConstraintError') {
      throw new ExpenseCategoryNameExistsError();
    }
    throw new ExpenseCategoryWriteUnavailableError();
  }
}

async function deleteCategory(categoryId, overrides = {}) {
  const { ExpenseCategory, Expense } = getDependencies(overrides).models;

  try {
    const category = await ExpenseCategory.findByPk(categoryId);
    if (!category) {
      throw new ExpenseCategoryNotFoundError();
    }
    if ((await Expense.count({ where: { categoryId } })) > 0) {
      throw new ExpenseCategoryInUseError();
    }
    await category.destroy();
  } catch (error) {
    if (isKnown(error)) {
      throw error;
    }
    if (error?.name === 'SequelizeForeignKeyConstraintError') {
      throw new ExpenseCategoryInUseError();
    }
    throw new ExpenseCategoryDeleteUnavailableError();
  }
}

module.exports = {
  ExpenseCategoryDeleteUnavailableError,
  ExpenseCategoryInUseError,
  ExpenseCategoryNameExistsError,
  ExpenseCategoryNotFoundError,
  ExpenseCategoryReadUnavailableError,
  ExpenseCategoryWriteUnavailableError,
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory
};