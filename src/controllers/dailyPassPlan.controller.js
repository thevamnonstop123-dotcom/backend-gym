'use strict';

const dailyPassPlanService = require('../services/dailyPassPlan.service');

function resolvePlanId(req) {
  return req.params.id ?? req.params.dailyPassId ?? req.params.planId;
}

function resolveActorId(req) {
  return req.user?.id ?? req.user?.user_id ?? null;
}

function handleError(err, next, res) {
  console.error('DAILY PASS ERROR:', err);

  const statusCode = err.statusCode || err.status;
  if (statusCode) {
    return res.status(statusCode).json({ message: err.message });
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
    message: err.message || 'Internal Server Error',
  });
}

const dailyPassPlanController = {
  async list(req, res, next) {
    try {
      const data = await dailyPassPlanService.getAll(req.query);
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async detail(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await dailyPassPlanService.getById(planId);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async create(req, res, next) {
    try {
      const payload = {
        ...req.body,
        actorId: resolveActorId(req),
      };
      const data = await dailyPassPlanService.create(payload);
      return res.status(201).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async update(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const payload = {
        ...req.body,
        actorId: resolveActorId(req),
      };
      const data = await dailyPassPlanService.update(planId, payload);
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },

  async announce(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await dailyPassPlanService.announce(planId, {
        actorId: resolveActorId(req),
      });
      if (!data) {
        return res.status(404).json({ message: 'Daily pass plan not found' });
      }
      return res.status(200).json({ data });
    } catch (err) {
      return handleError(err, next, res);
    }
  },
};

module.exports = dailyPassPlanController;