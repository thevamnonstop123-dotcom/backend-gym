'use strict';

const dailyPassPlanService = require('../services/dailyPassPlan.service');

function handleError(err, next, res) {
  console.error('DAILY PASS ERROR:', err);

  if (err.statusCode) {
    return res.status(err.statusCode).json({ message: err.message });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ message: 'This daily pass tier already exists' });
  }

  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeDatabaseError') {
    return res.status(400).json({ message: err.message });
  }

  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).json({
    message: err.message || 'Internal Server Error'
  });
}

const dailyPassPlanController = {
  async list(req, res, next) {
    try {
      const data = await dailyPassPlanService.getAll(req.query);
      res.status(200).json({ data });
    } catch (err) {
      handleError(err, next, res);
    }
  },

  async detail(req, res, next) {
    try {
      const data = await dailyPassPlanService.getById(req.params.id);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      res.status(200).json({ data });
    } catch (err) {
      handleError(err, next, res);
    }
  },

  async create(req, res, next) {
    try {
      const data = await dailyPassPlanService.create(req.body);
      res.status(201).json({ data });
    } catch (err) {
      handleError(err, next, res);
    }
  },

  async update(req, res, next) {
    try {
      const data = await dailyPassPlanService.update(req.params.id, req.body);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      res.status(200).json({ data });
    } catch (err) {
      handleError(err, next, res);
    }
  },

  async announce(req, res, next) {
    try {
      const data = await dailyPassPlanService.announce(req.params.id);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      res.status(200).json({ data });
    } catch (err) {
      handleError(err, next, res);
    }
  },

  async remove(req, res, next) {
    try {
      const deleted = await dailyPassPlanService.remove(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      res.status(200).json({ deleted: true });
    } catch (err) {
      handleError(err, next, res);
    }
  }
};

module.exports = dailyPassPlanController;