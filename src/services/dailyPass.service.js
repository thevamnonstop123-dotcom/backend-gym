'use strict';

const { Op } = require('sequelize');
const db = require('../models');

const { sequelize, DailyPass, Member, Payment } = db;

const ALLOWED_PASS_STATUSES = ['active', 'used', 'expired', 'cancelled'];

async function listDailyPassesService({ status, visit_date, q } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = String(status).toLowerCase();
  }

  if (visit_date) {
    where.visit_date = visit_date;
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { pass_name: { [Op.like]: term } },
      { guest_name: { [Op.like]: term } },
      { guest_phone: { [Op.like]: term } },
      { '$member.full_name$': { [Op.like]: term } },
      { '$member.member_code$': { [Op.like]: term } },
      { '$member.phone$': { [Op.like]: term } },
    ];
  }

  const passes = await DailyPass.findAll({
    where,
    include: [
      {
        model: Member,
        as: 'member',
        attributes: ['member_id', 'member_code', 'full_name', 'phone', 'email'],
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
    order: [['daily_pass_id', 'DESC']],
  });

  return passes;
}

async function getDailyPassByIdService(dailyPassId) {
  const pass = await DailyPass.findByPk(dailyPassId, {
    include: [
      {
        model: Member,
        as: 'member',
        required: false,
      },
      {
        model: Payment,
        as: 'payments',
        order: [['payment_id', 'DESC']],
        required: false,
      },
    ],
  });

  if (!pass) {
    const err = new Error('Daily pass record not found.');
    err.statusCode = 404;
    throw err;
  }

  return pass;
}

async function updateDailyPassStatusService(dailyPassId, input = {}) {
  const nextStatus = String(input.status || '').toLowerCase();
  if (!ALLOWED_PASS_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid daily pass status. Allowed values: ${ALLOWED_PASS_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const tx = await sequelize.transaction();
  try {
    const pass = await DailyPass.findByPk(dailyPassId, { transaction: tx });
    if (!pass) {
      const err = new Error('Daily pass record not found.');
      err.statusCode = 404;
      throw err;
    }

    const updates = { status: nextStatus };
    if (nextStatus === 'used' && !pass.checked_in_at) {
      updates.checked_in_at = new Date();
    }

    await pass.update(updates, { transaction: tx });
    await tx.commit();
    return pass;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function checkInDailyPassService(dailyPassId) {
  const tx = await sequelize.transaction();
  try {
    const pass = await DailyPass.findByPk(dailyPassId, { transaction: tx });
    if (!pass) {
      const err = new Error('Daily pass record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (pass.status === 'cancelled') {
      const err = new Error('Cancelled daily pass cannot be checked in.');
      err.statusCode = 400;
      throw err;
    }

    await pass.update(
      {
        status: 'used',
        checked_in_at: pass.checked_in_at || new Date(),
      },
      { transaction: tx }
    );

    await tx.commit();
    return pass;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  listDailyPassesService,
  getDailyPassByIdService,
  updateDailyPassStatusService,
  checkInDailyPassService,
};