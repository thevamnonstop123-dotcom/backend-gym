'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const dailyPassController = require('../controllers/dailyPass.controller');

// List daily passes (?status=&visit_date=&q=)
router.get('/', authorize(...P.DAILY_PASS_READ), dailyPassController.listDailyPasses);

// Get daily pass details + linked payments
router.get('/:dailyPassId', authorize(...P.DAILY_PASS_READ), dailyPassController.getDailyPassById);

// Update daily pass status
router.patch('/:dailyPassId/status', authorize(...P.DAILY_PASS_UPDATE), dailyPassController.updateDailyPassStatus);

// Mark daily pass checked-in / used
router.post('/:dailyPassId/check-in', authorize(...P.ATTENDANCE_CREATE), dailyPassController.checkInDailyPass);

module.exports = router;