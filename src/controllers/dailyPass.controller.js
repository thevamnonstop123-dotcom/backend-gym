'use strict';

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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load daily passes.',
      error: err.message,
    });
  }
};

exports.getDailyPassById = async (req, res) => {
  try {
    const pass = await getDailyPassByIdService(req.params.dailyPassId);
    return res.status(200).json({ dailyPass: pass });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load daily pass details.',
      error: err.message,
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update daily pass status.',
      error: err.message,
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to check in daily pass.',
      error: err.message,
    });
  }
};