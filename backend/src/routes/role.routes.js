'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const { listRoles } = require('../controllers/role.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');

const router = express.Router();
router.use(authenticate);
router.use(authorize(...PERMISSIONS.USER_ROLE_SETTINGS));
router.get('/', listRoles);

module.exports = router;
