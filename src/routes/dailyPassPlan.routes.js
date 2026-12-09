'use strict';

const express = require('express');
const router = express.Router();
const dailyPassPlanController = require('../controllers/dailyPassPlan.controller');

// Auth / Role middleware ရှိရင် ဒီလို ထည့်သုံးနိုင်ပါတယ်:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.get('/', dailyPassPlanController.list);
router.get('/:id', dailyPassPlanController.detail);

router.post('/', dailyPassPlanController.create);
router.put('/:id', dailyPassPlanController.update);
router.patch('/:id', dailyPassPlanController.update);
router.patch('/:id/announce', dailyPassPlanController.announce);

module.exports = router;