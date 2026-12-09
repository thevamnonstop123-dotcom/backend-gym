const promotionService = require('../services/promotion.service');

async function getAll(req, res, next) {
  try {
    const data = await promotionService.listPromotions({
      role: req.user?.role,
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
  create,
  update,
  announce,
};