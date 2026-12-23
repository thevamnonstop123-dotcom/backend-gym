'use strict';
const router = require('express').Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const permissions = require('../constants/rbac/permissions');
const controller = require('../controllers/dashboard.controller');
router.get('/', authenticate, authorize(...permissions.DASHBOARD_VIEW), controller.get);
module.exports = router;
