'use strict';

const express = require('express');
const router = express.Router();
const promotionController = require('../controllers/promotion.controller');

// List promotions
router.get('/', promotionController.getAll);

// Get promotion by ID
router.get('/:promotionId', promotionController.getById);

// Create promotion
router.post('/', promotionController.create);

// Update promotion
router.put('/:promotionId', promotionController.update);

// Announce / unannounce promotion
router.patch('/:promotionId/announce', promotionController.announce);

module.exports = router;