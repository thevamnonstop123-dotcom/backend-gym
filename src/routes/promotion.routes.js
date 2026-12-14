const express = require('express');
const promotionController = require('../controllers/promotion.controller');

const router = express.Router();

// လိုအပ်ရင် auth / authorize middleware တွေကို ဒီနေရာမှာ ချိတ်ဆက်နိုင်ပါတယ် —
// ဥပမာ: const { authenticate, authorize } = require('../middlewares/auth.middleware');
// router.use(authenticate);

router.get('/', promotionController.getAll);
router.post('/validate', promotionController.validatePromo);
router.get('/:id', promotionController.getById);

router.post('/', promotionController.create);
router.put('/:id', promotionController.update);
router.patch('/:id/announce', promotionController.announce);

module.exports = router;