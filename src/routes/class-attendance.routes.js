
'use strict';

const express = require('express');
const router = express.Router();

const attendanceController = require('../controllers/class-attendance.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');

router.use(authenticate);

// Keep route access aligned with the central attendance permission matrix.
const canViewAttendance = authorize(...PERMISSIONS.ATTENDANCE_READ);

// Manage attendance: Admin, Receptionist
const canCreateAttendance = authorize(...PERMISSIONS.ATTENDANCE_CREATE);
const canUpdateAttendance = authorize(...PERMISSIONS.ATTENDANCE_UPDATE);

// GET all attendance
router.get(
  '/',
  canViewAttendance,
  attendanceController.listAttendances
);

// GET attendance detail
router.get(
  '/:id',
  canViewAttendance,
  attendanceController.getAttendance
);

// POST member attendance
router.post(
  '/member',
  canCreateAttendance,
  attendanceController.recordMemberAttendance
);

// POST guest attendance
router.post(
  '/guest',
  canCreateAttendance,
  attendanceController.recordGuestAttendance
);

// PATCH attendance status
router.patch(
  '/:id/status',
  canUpdateAttendance,
  attendanceController.updateAttendanceStatus
);

module.exports = router;
