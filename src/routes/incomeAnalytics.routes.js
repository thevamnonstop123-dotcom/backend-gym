'use strict';

const express = require('express');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const incomeAnalyticsController = require('../controllers/incomeAnalytics.controller');
const { validateIncomeYear } = require('../validators/income-analytics.validator');

const router = express.Router();

router.get('/payments', authenticate, authorize(...P.REPORT_VIEW), validateIncomeYear, incomeAnalyticsController.payments);

module.exports = router;
