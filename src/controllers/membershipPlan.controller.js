'use strict';

const membershipPlanService = require('../services/membershipPlan.service');

function resolvePlanId(req) {
  return req.validated?.params?.planId;
}

function resolveActorId(req) {
  return req.user?.id ?? req.user?.user_id ?? null;
}

const membershipPlanController = {
  async list(req, res, next) {
    try {
      const data = await membershipPlanService.getAll(req.validated?.query ?? {});
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async detail(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.getById(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async create(req, res, next) {
    try {
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await membershipPlanService.create(payload);
      return res.status(201).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async update(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const payload = {
        ...(req.validated?.body ?? {}),
        actorId: resolveActorId(req),
      };
      const data = await membershipPlanService.update(planId, payload);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async announce(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.announce(planId, {
        actorId: resolveActorId(req),
      });
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const planId = resolvePlanId(req);
      const data = await membershipPlanService.remove(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = membershipPlanController;
