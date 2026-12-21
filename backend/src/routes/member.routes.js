
'use strict';

const express = require('express');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');
const controller = require('../controllers/member.controller');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(...PERMISSIONS.MEMBER_READ),
  controller.searchMembers
);

router.post(
  '/',
  authorize(...PERMISSIONS.MEMBER_CREATE),
  controller.createMember
);

router.put(
  '/:id',
  authorize(...PERMISSIONS.MEMBER_UPDATE),
  controller.updateMember
);

router.delete(
  '/:id',
  authorize(...PERMISSIONS.MEMBER_DELETE),
  controller.deleteMember
);

module.exports = router;
