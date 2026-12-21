
'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');

const {
  changeStaffRole,
  assignStaffAccount,
  changeStaffStatus,
  createStaff,
  deleteStaffImage,
  getStaffById,
  getStaffImage,
  listStaff,
  uploadStaffImage,
  updateStaff
} = require('../controllers/staff.controller');

const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');

const {
  validateCreateStaff,
  validateChangeStaffRole,
  validateAssignStaffAccount,
  validateListStaff,
  validateStaffId,
  validateStaffStatus,
  validateUpdateStaff
} = require('../validators/staff.validator');

const { uploadStaffImage: parseStaffImage } = require('../middleware/staff-image-upload');

const router = express.Router();

router.use(authenticate);

// Admin and Receptionist can view staff.
router.get(
  '/',
  authorize(...PERMISSIONS.STAFF_READ),
  validateListStaff,
  listStaff
);

// Admin and Receptionist can create staff records.
router.post(
  '/',
  authorize(...PERMISSIONS.STAFF_CREATE),
  validateCreateStaff,
  createStaff
);

// Remaining staff management operations are Admin-only.
router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT));

router.get('/:staffId', validateStaffId, getStaffById);
router.patch('/:staffId/role', validateStaffId, validateChangeStaffRole, changeStaffRole);
router.post('/:staffId/account', validateStaffId, validateAssignStaffAccount, assignStaffAccount);
router.patch('/:staffId/status', validateStaffId, validateStaffStatus, changeStaffStatus);
router.post('/:staffId/image', validateStaffId, parseStaffImage, uploadStaffImage);
router.get('/:staffId/image', validateStaffId, getStaffImage);
router.delete('/:staffId/image', validateStaffId, deleteStaffImage);
router.put('/:staffId', validateStaffId, validateUpdateStaff, updateStaff);

module.exports = router;
