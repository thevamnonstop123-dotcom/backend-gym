
'use strict';

const service = require('../services/class-schedule.service');

function handleError(err, next, res) {
  // Debug: Show actual error in backend terminal
  console.error('\n========== CLASS SCHEDULE ERROR ==========');
  console.error('Error Name:', err.name);
  console.error('Error Message:', err.message);
  console.error('Full Error:', err);
  console.error('==========================================\n');

  if (err.statusCode || err.status) {
    return res.status(err.statusCode || err.status).json({
      message: err.message
    });
  }

  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({
      message: 'This class schedule is linked to other records and cannot be deleted.'
    });
  }

  if (
    err.name === 'SequelizeValidationError' ||
    err.name === 'SequelizeDatabaseError'
  ) {
    return res.status(400).json({
      message: 'Invalid class schedule data'
    });
  }

  if (res.headersSent) return next(err);

  return res.status(500).json({
    message: 'Internal Server Error'
  });
}

module.exports = {
  // Get all class schedules
  async list(req, res, next) {
    try {
      const data = await service.getAll(req.query);

      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  // Get active trainers
  async trainers(req, res, next) {
    try {
      const data = await service.getTrainers();

      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  // Get class schedule detail
  async detail(req, res, next) {
    try {
      const data = await service.getById(req.params.id);

      if (!data) {
        return res.status(404).json({
          message: 'Class schedule not found'
        });
      }

      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  // Create class schedule
  async create(req, res, next) {
    try {
      const data = await service.create(
        req.body,
        req.user.userId
      );

      return res.status(201).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  // Update class schedule
  async update(req, res, next) {
    try {
      const data = await service.update(
        req.params.id,
        req.body
      );

      if (!data) {
        return res.status(404).json({
          message: 'Class schedule not found'
        });
      }

      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  // Delete class schedule
  async remove(req, res, next) {
    try {
      const deleted = await service.remove(req.params.id);

      if (!deleted) {
        return res.status(404).json({
          message: 'Class schedule not found'
        });
      }

      return res.status(200).json({
        deleted: true
      });
    } catch (err) {
      return handleError(err, next, res);
    }
  }
};
