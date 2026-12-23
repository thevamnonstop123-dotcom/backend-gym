'use strict';

const { Op } = require('sequelize');
const { Payment } = require('../models');

const incomeAnalyticsService = {
  async getVerifiedPaymentsForYear(year) {
    const start = new Date(`${year}-01-01T00:00:00.000Z`);
    const end = new Date(`${Number(year) + 1}-01-01T00:00:00.000Z`);

    const rows = await Payment.findAll({
      attributes: ['payment_id', 'amount', 'status', 'verification_status', 'paid_at'],
      where: {
        verification_status: 'verified',
        status: { [Op.in]: ['paid', 'partial'] },
        paid_at: { [Op.gte]: start, [Op.lt]: end },
      },
      order: [['paid_at', 'ASC'], ['payment_id', 'ASC']],
    });

    return rows.map((row) => {
      const payment = typeof row.get === 'function' ? row.get({ plain: true }) : row;
      return {
        id: payment.payment_id,
        amount: Number(payment.amount),
        status: payment.status,
        verification_status: payment.verification_status,
        paid_at: payment.paid_at,
      };
    });
  },
};

module.exports = incomeAnalyticsService;
