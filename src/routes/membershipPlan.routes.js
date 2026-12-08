'use strict';

const express = require('express');
const router = express.Router();
const membershipPlanController = require('../controllers/membershipPlan.controller');

// Auth / Role middleware ရှိရင် ဒီလို ထည့်သုံးနိုင်ပါတယ်:
// const { requireAuth, requireRole } = require('../middleware/auth.middleware');

router.get('/', membershipPlanController.list);
router.get('/:id', membershipPlanController.detail);
router.post('/', membershipPlanController.create);
router.patch('/:id', membershipPlanController.update);
router.put('/:id', membershipPlanController.update);
router.patch('/:id/announce', membershipPlanController.announce);
router.delete('/:id', membershipPlanController.remove);

module.exports = router;