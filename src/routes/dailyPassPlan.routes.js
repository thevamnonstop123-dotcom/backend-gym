'use strict';

const express = require('express');
const router = express.Router();
const dailyPassPlanController = require('../controllers/dailyPassPlan.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const validator = require('../validators/daily-pass.validator');

// Auth / Role middleware ရှိရင် ဒီလို ထည့်သုံးနိုင်ပါတယ်:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/', authorize(...P.DAILY_PASS_READ), validator.validateListDailyPasses, dailyPassPlanController.list);
router.get('/:dailyPassId', authorize(...P.DAILY_PASS_READ), validator.validateDailyPassId, dailyPassPlanController.detail);

router.post('/', authorize(...P.DAILY_PASS_CREATE), validator.validateCreateDailyPass, dailyPassPlanController.create);
router.put('/:dailyPassId', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateUpdateDailyPass, dailyPassPlanController.update);
router.patch('/:dailyPassId', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateUpdateDailyPass, dailyPassPlanController.update);
router.patch('/:dailyPassId/announce', authorize(...P.DAILY_PASS_UPDATE), validator.validateDailyPassId, validator.validateDailyPassAnnouncement, dailyPassPlanController.announce);

module.exports = router;
