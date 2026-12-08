'use strict';

const membershipPlanService = require('../services/membershipPlan.service');

const membershipPlanController = {
  async list(req, res, next) {
    try {
      const data = await membershipPlanService.getAll(req.query);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  },

  async detail(req, res, next) {
    try {
      const data = await membershipPlanService.getById(req.params.id);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const data = await membershipPlanService.create(req.body);
      res.status(201).json({ data });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const data = await membershipPlanService.update(req.params.id, req.body);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  },

  async announce(req, res, next) {
    try {
      const data = await membershipPlanService.announce(req.params.id);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const data = await membershipPlanService.remove(req.params.id);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = membershipPlanController;