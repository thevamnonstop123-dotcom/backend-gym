'use strict';

const historyAnalyticsService = require('../services/historyAnalytics.service');

const historyAnalyticsController = {
  async overview(req, res, next) {
    try {
      const filters = {
        category: req.query.category,
        search: req.query.search,
        fromDate: req.query.fromDate ?? req.query.from_date,
        toDate: req.query.toDate ?? req.query.to_date,
      };

      const data = await historyAnalyticsService.getOverview(filters);
      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = historyAnalyticsController;