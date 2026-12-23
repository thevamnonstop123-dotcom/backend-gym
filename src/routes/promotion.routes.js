'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');
router.use(authenticate);
const promotionController = require('../controllers/promotion.controller');

// List promotions
router.get('/', authorize(...P.DISCOUNT_PROMOTION_READ), promotionController.getAll);

// Get promotion by ID
router.get('/:promotionId', authorize(...P.DISCOUNT_PROMOTION_READ), promotionController.getById);

// Create promotion
router.post('/', authorize(...P.DISCOUNT_PROMOTION_CREATE), promotionController.create);

// Update promotion
router.put('/:promotionId', authorize(...P.DISCOUNT_PROMOTION_UPDATE), promotionController.update);

// Announce / unannounce promotion
router.patch('/:promotionId/announce', authorize(...P.DISCOUNT_PROMOTION_UPDATE), promotionController.announce);

module.exports = router;