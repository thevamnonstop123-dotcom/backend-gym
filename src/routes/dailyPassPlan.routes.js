'use strict';

const express = require('express');
const router = express.Router();
const dailyPassPlanController = require('../controllers/dailyPassPlan.controller');

router.get('/', dailyPassPlanController.list);
router.get('/:id', dailyPassPlanController.detail);
router.post('/', dailyPassPlanController.create);
router.put('/:id', dailyPassPlanController.update);
router.patch('/:id', dailyPassPlanController.update);
router.patch('/:id/announce', dailyPassPlanController.announce);
router.delete('/:id', dailyPassPlanController.remove);

module.exports = router;