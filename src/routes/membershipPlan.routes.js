'use strict';

const express = require('express');
const router = express.Router();
const membershipPlanController = require('../controllers/membershipPlan.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const validator = require('../validators/membership-plan.validator');

// Auth / Role middleware ရှိရင် ဒီလို ထည့်သုံးနိုင်ပါတယ်:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/', authorize(...P.MEMBERSHIP_PLAN_READ), validator.validateListMembershipPlans, membershipPlanController.list);
router.get('/:planId', authorize(...P.MEMBERSHIP_PLAN_READ), validator.validateMembershipPlanId, membershipPlanController.detail);

router.post('/', authorize(...P.MEMBERSHIP_PLAN_CREATE), validator.validateCreateMembershipPlan, membershipPlanController.create);
router.patch('/:planId', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateUpdateMembershipPlan, membershipPlanController.update);
router.put('/:planId', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateUpdateMembershipPlan, membershipPlanController.update);
router.patch('/:planId/announce', authorize(...P.MEMBERSHIP_PLAN_UPDATE), validator.validateMembershipPlanId, validator.validateMembershipPlanAnnouncement, membershipPlanController.announce);

module.exports = router;
