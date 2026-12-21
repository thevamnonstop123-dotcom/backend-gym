
'use strict';

const express = require('express');
const router = express.Router();

const controller = require('../controllers/gym-attendance.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');

// Authentication required for all routes
router.use(authenticate);

// Receptionist only: View gym attendance
router.get(
  '/',
  authorize(...PERMISSIONS.GYM_ATTENDANCE_READ),
  controller.listAttendances
);

router.get(
  '/:id',
  authorize(...PERMISSIONS.GYM_ATTENDANCE_READ),
  controller.getAttendance
);

// Receptionist only: Check-in / Check-out
router.post(
  '/check-in',
  authorize(...PERMISSIONS.GYM_ATTENDANCE_MANAGE),
  controller.checkIn
);

router.patch(
  '/check-out/:memberId',
  authorize(...PERMISSIONS.GYM_ATTENDANCE_MANAGE),
  controller.checkOut
);

module.exports = router;