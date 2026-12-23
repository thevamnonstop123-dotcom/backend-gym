'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { expireDailyPassGuests } = require('./guest-status.service');

const { sequelize, DailyPass, Guest, Payment } = db;

const ALLOWED_PASS_STATUSES = ['active', 'inactive', 'blocked'];

async function listDailyPassesService({ status, visit_date, q } = {}) {
  await expireDailyPassGuests();
  const where = {};
  const normalizedStatus = status ? String(status).toLowerCase() : null;
  const guestStatusFilter = ALLOWED_PASS_STATUSES.includes(normalizedStatus);

  if (normalizedStatus && normalizedStatus !== 'all') {
    if (guestStatusFilter) {
      where['$guest.status$'] = normalizedStatus;
    } else {
      where.status = normalizedStatus;
    }
  }

  if (visit_date) {
    const start = new Date(`${visit_date}T00:00:00.000Z`);
    const end = new Date(`${visit_date}T23:59:59.999Z`);
    where.created_at = { [Op.between]: [start, end] };
  }

  const transactions = await Payment.findAll({
    attributes: ['payment_id', 'receipt_no', 'payment_type', 'guest_id', 'daily_pass_id', 'item_name_snapshot', 'amount', 'payment_method', 'reference_id', 'paid_at', 'status', 'verification_status', 'verified_by_name', 'verified_at', 'created_by_user_id','created_by_name', 'created_by_role', 'created_at'],
    include: [
      {
        model: Guest,
        as: 'guest',
        attributes: ['guestId', 'fullName', 'phone', 'guestType', 'status', 'activeUntil', 'visitCount', 'lastVisitedAt'],
        required: Boolean(q) || guestStatusFilter,
      },
      {
        model: DailyPass,
        as: 'dailyPass',
        attributes: ['daily_pass_id', 'tier', 'price'],
        required: false,
      },
    ],
    where: {
      ...where,
      payment_type: 'daily',
      ...(q ? {
        [Op.or]: [
          { receipt_no: { [Op.like]: `%${String(q).trim()}%` } },
          { item_name_snapshot: { [Op.like]: `%${String(q).trim()}%` } },
          { '$guest.fullName$': { [Op.like]: `%${String(q).trim()}%` } },
          { '$guest.phone$': { [Op.like]: `%${String(q).trim()}%` } },
        ],
      } : {}),
    },
    order: [['payment_id', 'DESC']],
  });

  return transactions.map((payment) => {
    const row = payment.get({ plain: true });
    return {
      ...row,
      created_by: row.created_by_name || row.created_by_role || null,
      id: row.payment_id,
      daily_pass_id: row.payment_id,
      payment_id: row.payment_id,
      receipt_no: row.receipt_no,
      plan_id: row.daily_pass_id,
      pass_name: row.item_name_snapshot || row.dailyPass?.tier || 'Daily Pass',
      guest_name: row.guest?.fullName || null,
      guest_phone: row.guest?.phone || null,
      full_name: row.guest?.fullName || null,
      phone: row.guest?.phone || null,
      visit_date: row.created_at,
      guest_status: row.guest?.status || null,
      active_until: row.guest?.activeUntil || null,
      payment_status: row.status,
      status: row.guest?.status || row.status,
    };
  });
}

async function getDailyPassByIdService(dailyPassId) {
  await expireDailyPassGuests();
  const pass = await Payment.findOne({
    where: { payment_id: dailyPassId, payment_type: 'daily' },
    include: [
      { model: Guest, as: 'guest', required: false },
      { model: DailyPass, as: 'dailyPass', required: false },
    ],
  });

  if (!pass) {
    const err = new Error('Daily pass record not found.');
    err.statusCode = 404;
    throw err;
  }

  const row = pass.get({ plain: true });
  return {
    ...row,
    created_by: row.created_by_name || row.created_by_role || null,
    id: row.payment_id,
    daily_pass_id: row.payment_id,
    payment_id: row.payment_id,
    receipt_no: row.receipt_no,
    plan_id: row.daily_pass_id,
    pass_name: row.item_name_snapshot || row.dailyPass?.tier || 'Daily Pass',
    guest_name: row.guest?.fullName || null,
    guest_phone: row.guest?.phone || null,
    full_name: row.guest?.fullName || null,
    phone: row.guest?.phone || null,
    visit_date: row.created_at,
    guest_status: row.guest?.status || null,
    active_until: row.guest?.activeUntil || null,
    payment_status: row.status,
    status: row.guest?.status || row.status,
  };
}

async function updateDailyPassStatusService(dailyPassId, input = {}) {
  const nextStatus = String(input.status || '').toLowerCase();
  if (!ALLOWED_PASS_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid guest status. Allowed values: ${ALLOWED_PASS_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({
      where: { payment_id: dailyPassId, payment_type: 'daily' },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!payment) {
      const err = new Error('Daily pass record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!payment.guest_id) {
      const err = new Error('This daily pass record has no linked guest.');
      err.statusCode = 400;
      throw err;
    }

    const guest = await Guest.findByPk(payment.guest_id, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!guest) {
      const err = new Error('Guest record not found.');
      err.statusCode = 404;
      throw err;
    }

    await guest.update({ status: nextStatus }, { transaction: tx });
    await tx.commit();
    const paymentRow =
      typeof payment.get === 'function' ? payment.get({ plain: true }) : payment;
    const guestRow =
      typeof guest.toJSON === 'function' ? guest.toJSON() : guest;
    return {
      ...paymentRow,
      guest: guestRow,
      guest_status: guestRow.status,
      active_until: guestRow.activeUntil || guestRow.active_until || null,
      payment_status: paymentRow.status,
      status: guestRow.status,
    };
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
