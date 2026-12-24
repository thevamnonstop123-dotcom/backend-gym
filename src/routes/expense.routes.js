'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const {
  createExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  monthlyReport,
  updateExpense
} = require('../controllers/expense.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const {
  validateExpenseBody,
  validateExpenseId,
  validateListExpenses,
  validateReportQuery
} = require('../validators/expense.validator');

const router = express.Router();

// Authorization runs before validation so a forbidden role always gets 403.
router.use(authenticate);
// '/report' must be declared before '/:expenseId'.
router.get('/report', authorize(...PERMISSIONS.REPORT_VIEW), validateReportQuery, monthlyReport);
router.get('/', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateListExpenses, listExpenses);
router.get('/:expenseId', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateExpenseId, getExpense);
router.post('/', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateExpenseBody, createExpense);
router.put(
  '/:expenseId',
  authorize(...PERMISSIONS.EXPENSE_MANAGEMENT),
  validateExpenseId,
  validateExpenseBody,
  updateExpense
);
router.delete('/:expenseId', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateExpenseId, deleteExpense);

module.exports = router;