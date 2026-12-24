'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const {
  createEquipment,
  deleteEquipment,
  getEquipment,
  listEquipment,
  updateEquipment
} = require('../controllers/equipment.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const {
  validateEquipmentBody,
  validateEquipmentId,
  validateListEquipment
} = require('../validators/equipment.validator');

const router = express.Router();

// Authorization runs before validation so a forbidden role always gets 403.
router.use(authenticate);
router.get('/', authorize(...PERMISSIONS.EQUIPMENT_READ), validateListEquipment, listEquipment);
router.get('/:equipmentId', authorize(...PERMISSIONS.EQUIPMENT_READ), validateEquipmentId, getEquipment);
router.post('/', authorize(...PERMISSIONS.EQUIPMENT_CREATE), validateEquipmentBody, createEquipment);
router.put(
  '/:equipmentId',
  authorize(...PERMISSIONS.EQUIPMENT_UPDATE),
  validateEquipmentId,
  validateEquipmentBody,
  updateEquipment
);
router.delete('/:equipmentId', authorize(...PERMISSIONS.EQUIPMENT_DELETE), validateEquipmentId, deleteEquipment);

module.exports = router;