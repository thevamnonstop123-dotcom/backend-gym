'use strict';

const express = require('express');
const router = express.Router();
const dailyPassController = require('../controllers/dailyPass.controller');

// List daily passes (?status=&visit_date=&q=)
router.get('/', dailyPassController.listDailyPasses);

// Get daily pass details + linked payments
router.get('/:dailyPassId', dailyPassController.getDailyPassById);

// Update daily pass status
router.patch('/:dailyPassId/status', dailyPassController.updateDailyPassStatus);

// Mark daily pass checked-in / used
router.post('/:dailyPassId/check-in', dailyPassController.checkInDailyPass);

module.exports = router;