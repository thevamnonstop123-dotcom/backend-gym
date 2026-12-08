'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const { createUser, listUnlinked } = require('../controllers/user.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const { validateCreateUser, validateUnlinkedUsers } = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate);
router.use(authorize(...PERMISSIONS.USER_ROLE_SETTINGS));
router.get('/unlinked', validateUnlinkedUsers, listUnlinked);
router.post('/', validateCreateUser, createUser);

module.exports = router;
