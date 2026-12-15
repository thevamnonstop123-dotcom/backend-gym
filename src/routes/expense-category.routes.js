'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory
} = require('../controllers/expense-category.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const {
  validateCategoryBody,
  validateCategoryId,
  validateListCategories
} = require('../validators/expense-category.validator');

const router = express.Router();

router.use(authenticate);
router.get('/', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateListCategories, listCategories);
router.post('/', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateCategoryBody, createCategory);
router.put(
  '/:categoryId',
  authorize(...PERMISSIONS.EXPENSE_MANAGEMENT),
  validateCategoryId,
  validateCategoryBody,
  updateCategory
);
router.delete('/:categoryId', authorize(...PERMISSIONS.EXPENSE_MANAGEMENT), validateCategoryId, deleteCategory);

module.exports = router;