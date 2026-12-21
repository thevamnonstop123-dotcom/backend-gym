'use strict';

const incomingError = require('../utils/incoming-error');

const {
  listDailyPassesService,
  getDailyPassByIdService,
  updateDailyPassStatusService,
  checkInDailyPassService,
} = require('../services/dailyPass.service');

exports.listDailyPasses = async (req, res) => {
  try {
    const passes = await listDailyPassesService(req.query);
    return res.status(200).json({
      data: passes,
      total: passes.length,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.getDailyPassById = async (req, res) => {
  try {
    const pass = await getDailyPassByIdService(req.params.dailyPassId);
    return res.status(200).json({ dailyPass: pass });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.updateDailyPassStatus = async (req, res) => {
  try {
    const pass = await updateDailyPassStatusService(req.params.dailyPassId, req.body);
    return res.status(200).json({
      message: 'Daily pass status updated.',
      dailyPass: pass,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.checkInDailyPass = async (req, res) => {
  try {
    const pass = await checkInDailyPassService(req.params.dailyPassId);
    return res.status(200).json({
      message: 'Daily pass checked in successfully.',
      dailyPass: pass,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};