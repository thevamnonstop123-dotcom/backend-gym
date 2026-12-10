'use strict';

const historyAnalyticsService = require('../services/historyAnalytics.service');

const historyAnalyticsController = {
  async overview(req, res, next) {
    try {
      const filters = req.validated?.query ?? {};
      const data = await historyAnalyticsService.getOverview(filters);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = historyAnalyticsController;
