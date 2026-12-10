const express = require('express');
const promotionController = require('../controllers/promotion.controller');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const validator = require('../validators/promotion.validator');

const router = express.Router();

// လိုအပ်ရင် auth / authorize middleware တွေကို ဒီနေရာမှာ ချိတ်ဆက်နိုင်ပါတယ် —
// ဥပမာ: const { authenticate, authorize } = require('../middlewares/auth.middleware');
// router.use(authenticate);

router.use(authenticate);
router.get('/', authorize(...P.DISCOUNT_PROMOTION_READ), validator.validateListPromotions, promotionController.getAll);
router.get('/:promotionId', authorize(...P.DISCOUNT_PROMOTION_READ), validator.validatePromotionId, promotionController.getById);

router.post('/', authorize(...P.DISCOUNT_PROMOTION_CREATE), validator.validateCreatePromotion, promotionController.create);
router.put('/:promotionId', authorize(...P.DISCOUNT_PROMOTION_UPDATE), validator.validatePromotionId, validator.validateUpdatePromotion, promotionController.update);
router.patch('/:promotionId', authorize(...P.DISCOUNT_PROMOTION_UPDATE), validator.validatePromotionId, validator.validateUpdatePromotion, promotionController.update);
router.patch('/:promotionId/announce', authorize(...P.DISCOUNT_PROMOTION_UPDATE), validator.validatePromotionId, validator.validatePromotionAnnouncement, promotionController.announce);

module.exports = router;
