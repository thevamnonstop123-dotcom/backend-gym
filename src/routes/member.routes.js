'use strict';

const express = require('express');
const router = express.Router();
const memberController = require('../controllers/member.controller');

// List & search members (?status=&q=&page=&limit=)
router.get('/', memberController.listMembers);

// Get member details with subscriptions & payments
router.get('/:memberId', memberController.getMemberById);

// Update member profile fields
router.put('/:memberId', memberController.updateMemberProfile);
router.patch('/:memberId', memberController.updateMemberProfile);

// Update member status (active / inactive / blocked)
router.patch('/:memberId/status', memberController.updateMemberStatus);

module.exports = router;