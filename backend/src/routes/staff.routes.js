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
router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT));
router.get('/', validateListStaff, listStaff);
router.post('/', validateCreateStaff, createStaff);
router.get('/:staffId', validateStaffId, getStaffById);
router.patch('/:staffId/role', validateStaffId, validateChangeStaffRole, changeStaffRole);
router.post('/:staffId/account', validateStaffId, validateAssignStaffAccount, assignStaffAccount);
router.patch('/:staffId/status', validateStaffId, validateStaffStatus, changeStaffStatus);
router.post('/:staffId/image', validateStaffId, parseStaffImage, uploadStaffImage);
router.get('/:staffId/image', validateStaffId, getStaffImage);
router.delete('/:staffId/image', validateStaffId, deleteStaffImage);
router.put('/:staffId', validateStaffId, validateUpdateStaff, updateStaff);

module.exports = router;
