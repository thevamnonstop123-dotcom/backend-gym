'use strict';

const membershipPlanService = require('../services/membershipPlan.service');

const membershipPlanController = {
  async list(req, res, next) {
    try {
      const data = await membershipPlanService.getAll(req.query);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async detail(req, res, next) {
    try {
      const planId = req.params.id ?? req.params.planId;
      const data = await membershipPlanService.getById(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async create(req, res, next) {
    try {
      const data = await membershipPlanService.create(req.body);
      return res.status(201).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async update(req, res, next) {
    try {
      const planId = req.params.id ?? req.params.planId;
      const data = await membershipPlanService.update(planId, req.body);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async announce(req, res, next) {
    try {
      const planId = req.params.id ?? req.params.planId;
      const data = await membershipPlanService.announce(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const planId = req.params.id ?? req.params.planId;
      const data = await membershipPlanService.remove(planId);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = membershipPlanController;