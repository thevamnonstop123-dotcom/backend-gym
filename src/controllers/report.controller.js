'use strict';

const service = require('../services/report/report.service');

function createFinancialReportHandler(report) {
  return async function financialReport(req, res, next) {
    try {
      res.status(200).json({ data: { report: await report(req.validated.query) } });
    } catch (error) {
      next(error);
    }
  };
}

function createPaymentReportHandler(report) {
  return async function paymentReport(req, res, next) {
    try {
      res.status(200).json({ data: await report(req.validated.query) });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createFinancialReportHandler,
  createPaymentReportHandler,
  financialReport: createFinancialReportHandler(service.getFinancialReport),
  paymentReport: createPaymentReportHandler(service.getPaymentReport)
};