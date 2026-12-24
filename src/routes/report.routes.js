'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const { financialReport, paymentReport } = require('../controllers/report.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const { validateFinancialQuery, validatePaymentQuery } = require('../validators/report.validator');

const router = express.Router();

// Reports are read-only and limited to the roles with REPORT_VIEW (Admin, Accountant).
router.use(authenticate);
router.get('/financial', authorize(...PERMISSIONS.REPORT_VIEW), validateFinancialQuery, financialReport);
router.get('/payments', authorize(...PERMISSIONS.REPORT_VIEW), validatePaymentQuery, paymentReport);

module.exports = router;