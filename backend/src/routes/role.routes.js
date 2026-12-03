'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/permissions');
const { listRoles } = require('../controllers/role.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = express.Router();
router.use(authenticate);
router.use(authorize(...PERMISSIONS.USER_ROLE_SETTINGS));
router.get('/', listRoles);

module.exports = router;
