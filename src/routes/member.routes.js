'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const memberController = require('../controllers/member.controller');

// List & search members (?status=&q=&page=&limit=)
router.get('/', authorize(...P.MEMBER_READ.filter((role) => role !== 'Trainer')), memberController.listMembers);

// Get member details with subscriptions & payments
router.get('/:memberId', authorize(...P.MEMBER_READ.filter((role) => role !== 'Trainer')), memberController.getMemberById);

// Update member profile fields
router.put('/:memberId', authorize(...P.MEMBER_UPDATE), memberController.updateMemberProfile);
router.patch('/:memberId', authorize(...P.MEMBER_UPDATE), memberController.updateMemberProfile);

// Update member status (active / inactive / blocked)
router.patch('/:memberId/status', authorize(...P.MEMBER_UPDATE), memberController.updateMemberStatus);

module.exports = router;