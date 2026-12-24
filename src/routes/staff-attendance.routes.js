
'use strict';

const express = require('express');

const {
  listAttendances,
  getAttendance,
  createAttendance,
  checkIn,
  checkOut,
  deleteAttendance
} = require('../controllers/staff-attendance.controller');

const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');

const router = express.Router();

const canRead = authorize(...PERMISSIONS.STAFF_ATTENDANCE_READ);
const canManage = authorize(...PERMISSIONS.STAFF_ATTENDANCE_MANAGE);
const canDelete = authorize(...PERMISSIONS.STAFF_ATTENDANCE_MANAGE);

// Authenticate all requests
router.use(authenticate);

// View all staff attendance
router.get('/', canRead, listAttendances);

// Create manual staff attendance
router.post('/', canManage, createAttendance);

// Check-in staff
router.post('/check-in', canManage, checkIn);

// Check-out staff
router.post('/check-out', canManage, checkOut);

// Delete staff attendance
router.delete('/:id', canDelete, deleteAttendance);

// View single attendance
router.get('/:id', canRead, getAttendance);

module.exports = router;
