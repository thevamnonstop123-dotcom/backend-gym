'use strict';

const promotionService = require('../services/promotion.service');

function resolveBody(req) {
  const validatedBody = req.validated?.body;
  const rawBody = req.body;

  if (
    validatedBody &&
    typeof validatedBody === 'object' &&
    Object.keys(validatedBody).length > 0 &&
    (validatedBody.code !== undefined ||
      rawBody?.code === undefined ||
      typeof rawBody !== 'object')
  ) {
    return validatedBody;
  }

  if (rawBody && typeof rawBody === 'object') {
    return {
      ...(validatedBody && typeof validatedBody === 'object' ? validatedBody : {}),
      ...rawBody,
    };
  }

  return validatedBody && typeof validatedBody === 'object' ? validatedBody : {};
}

function resolvePromotionId(req) {
  return (
    req.validated?.params?.promotionId ??
    req.params?.promotionId ??
    req.params?.id
  );
}

async function getAll(req, res, next) {
  try {
    const data = await promotionService.listPromotions({
      ...(req.validated?.query ?? {}),
      ...(req.query && typeof req.query === 'object' ? req.query : {}),
      role: req.user?.role,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const promotionId = resolvePromotionId(req);
    const data = await promotionService.getPromotionById(promotionId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const payload = resolveBody(req);
    const data = await promotionService.createPromotion(payload);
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
    const promotionId = resolvePromotionId(req);
    const payload = resolveBody(req);
    const data = await promotionService.updatePromotion(promotionId, payload);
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
    const promotionId = resolvePromotionId(req);
    const payload = resolveBody(req);
    const data = await promotionService.announcePromotion(
      promotionId,
      payload?.announced
    );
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