'use strict';

const express = require('express');
const historyAnalyticsController = require('../controllers/historyAnalytics.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const { validateHistoryAnalyticsQuery } = require('../validators/history-analytics.validator');

const router = express.Router();

router.get('/', authenticate, authorize(...P.REPORT_VIEW), validateHistoryAnalyticsQuery, historyAnalyticsController.overview);

module.exports = router;
