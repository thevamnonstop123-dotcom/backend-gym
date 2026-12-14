const promotionService = require('../services/promotion.service');

async function getAll(req, res, next) {
  try {
    const applicableTo = req.query.applicable_to ?? req.query.applicableTo;
    const data = await promotionService.listPromotions({
      role: req.user?.role,
      applicableTo,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const data = await promotionService.getPromotionById(req.params.id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function validatePromo(req, res, next) {
  try {
    const code = req.body?.code ?? req.query?.code;
    const targetType =
      req.body?.target_type ??
      req.body?.targetType ??
      req.body?.applicable_to ??
      req.query?.target_type ??
      req.query?.applicable_to;
    const referenceDate =
      req.body?.reference_date ??
      req.body?.referenceDate ??
      req.body?.pass_date ??
      req.query?.reference_date;

    const data = await promotionService.validatePromotionForContext({
      code,
      targetType,
      referenceDate,
    });

    return res.status(200).json({
      success: true,
      message: 'Promotion code is valid.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = await promotionService.createPromotion(req.body);
    return res.status(201).json({
      success: true,
      message: 'Promotion created successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const data = await promotionService.updatePromotion(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Promotion updated successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function announce(req, res, next) {
  try {
    const data = await promotionService.announcePromotion(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Promotion announced successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAll,
  getById,
  validatePromo,
  create,
  update,
  announce,
};