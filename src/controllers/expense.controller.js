'use strict';

const service = require('../services/expense/expense.service');

function createListExpensesHandler(list) {
  return async function listExpenses(req, res, next) {
    try {
      res.status(200).json({ data: await list(req.validated.query) });
    } catch (error) {
      next(error);
    }
  };
}

function createGetExpenseHandler(get) {
  return async function getExpense(req, res, next) {
    try {
      const expense = await get(req.validated.params.expenseId);
      res.status(200).json({ data: { expense } });
    } catch (error) {
      next(error);
    }
  };
}

function createCreateExpenseHandler(create) {
  return async function createExpense(req, res, next) {
    try {
      const expense = await create(req.validated.body, req.user.userId);
      res.status(201).json({ data: { expense } });
    } catch (error) {
      next(error);
    }
  };
}

function createUpdateExpenseHandler(update) {
  return async function updateExpense(req, res, next) {
    try {
      const expense = await update(req.validated.params.expenseId, req.validated.body);
      res.status(200).json({ data: { expense } });
    } catch (error) {
      next(error);
    }
  };
}

function createDeleteExpenseHandler(remove) {
  return async function deleteExpense(req, res, next) {
    try {
      await remove(req.validated.params.expenseId);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}

function createMonthlyReportHandler(report) {
  return async function monthlyReport(req, res, next) {
    try {
      res.status(200).json({ data: { report: await report(req.validated.query) } });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createCreateExpenseHandler,
  createDeleteExpenseHandler,
  createGetExpenseHandler,
  createListExpensesHandler,
  createMonthlyReportHandler,
  createUpdateExpenseHandler,
  createExpense: createCreateExpenseHandler(service.createExpense),
  deleteExpense: createDeleteExpenseHandler(service.deleteExpense),
  getExpense: createGetExpenseHandler(service.getExpenseById),
  listExpenses: createListExpensesHandler(service.listExpenses),
  monthlyReport: createMonthlyReportHandler(service.getMonthlyReport),
  updateExpense: createUpdateExpenseHandler(service.updateExpense)
};