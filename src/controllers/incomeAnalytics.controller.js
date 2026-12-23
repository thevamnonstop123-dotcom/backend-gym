'use strict';

const incomeAnalyticsService = require('../services/incomeAnalytics.service');

const incomeAnalyticsController = {
  async payments(req, res, next) {
    try {
      const year = Number(req.validated.query.year);
      const payments = await incomeAnalyticsService.getVerifiedPaymentsForYear(year);
      return res.status(200).json({ data: { payments }, payments, total: payments.length });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = incomeAnalyticsController;
