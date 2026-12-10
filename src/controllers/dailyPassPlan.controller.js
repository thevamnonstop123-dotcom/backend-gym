'use strict';

const dailyPassPlanService = require('../services/dailyPassPlan.service');

function resolvePlanId(req) {
  return req.validated?.params?.dailyPassId;
}

function resolveActorId(req) {
  return req.user?.id ?? req.user?.user_id ?? null;
}

function handleError(err, next) {
  return next(err);
}

const dailyPassPlanController = {
  async list(req, res, next) {
    try {
      const data = await dailyPassPlanService.getAll(req.validated?.query ?? {});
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
        ...(req.validated?.body ?? {}),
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
        ...(req.validated?.body ?? {}),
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
