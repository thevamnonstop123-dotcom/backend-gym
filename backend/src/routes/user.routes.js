'use strict';

const express = require('express');
const PERMISSIONS = require('../constants/permissions');
const { createUser } = require('../controllers/user.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { validateCreateUser } = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate);
router.use(authorize(...PERMISSIONS.USER_ROLE_SETTINGS));
router.post('/', validateCreateUser, createUser);

module.exports = router;
