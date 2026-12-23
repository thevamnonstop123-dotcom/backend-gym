"use strict";
const service = require("../services/trainer.service");
module.exports = {
  async list(req, res, next) {
    try {
      res
        .status(200)
        .json({
          data: await service.listTrainers(req.validated.query, req.user),
        });
    } catch (e) {
      next(e);
    }
  },
  async detail(req, res, next) {
    try {
      res
        .status(200)
        .json({
          data: {
            trainer: await service.getTrainerById(
              req.validated.trainerId,
              req.user,
            ),
          },
        });
    } catch (e) {
      next(e);
    }
  },
  async create(req, res, next) {
    try {
      res
        .status(201)
        .json({
          data: { trainer: await service.createTrainer(req.validated.body) },
        });
    } catch (e) {
      next(e);
    }
  },
  async update(req, res, next) {
    try {
      res
        .status(200)
        .json({
          data: {
            trainer: await service.updateTrainer(
              req.validated.trainerId,
              req.validated.body,
            ),
          },
        });
    } catch (e) {
      next(e);
    }
  },
  async remove(req, res, next) {
    try {
      await service.deleteTrainer(req.validated.trainerId);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  },
};
