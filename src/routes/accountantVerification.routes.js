'use strict';

const express = require('express');
const controller = require('../controllers/paymentVerification.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const ROLES = require('../constants/rbac/roles');

const router = express.Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.ACCOUNTANT));
router.get('/summary', controller.summary);
router.get('/queue', controller.queue);
router.post('/payments/bulk-verify', controller.bulkVerify);
router.post('/payments/:paymentId/verify', controller.verify);
router.post('/payments/:paymentId/reject', controller.reject);
router.post('/payments/:paymentId/flag', controller.flag);

module.exports = router;
