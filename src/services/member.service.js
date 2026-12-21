'use strict';

const { Op } = require('sequelize');
const db = require('../models');

const { sequelize, Member, Subscription, Payment } = db;

function normalizeEmptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
}

const ALLOWED_STATUSES = [
  'active',
  'inactive',
  'blocked',
  'expired',
  'suspended',
];

async function listMembersService({ status, q, page = 1, limit = 50 } = {}) {
  const where = {};

  if (status && String(status).toLowerCase() !== 'all') {
    where.status = String(status).toLowerCase();
  }

  if (q && String(q).trim() !== '') {
    const term = `%${String(q).trim()}%`;
    where[Op.or] = [
      { member_code: { [Op.like]: term } },
      { full_name: { [Op.like]: term } },
      { phone: { [Op.like]: term } },
      { email: { [Op.like]: term } },
    ];
  }

  const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  const { rows, count } = await Member.findAndCountAll({
    where,
    include: [
      {
        model: Subscription,
        as: 'subscriptions',
        separate: true,
        limit: 1,
        order: [
          ['end_date', 'DESC'],
          ['subscription_id', 'DESC'],
        ],
      },
    ],
    order: [['member_id', 'DESC']],
    limit: safeLimit,
    offset,
    distinct: true,
  });

  return {
    data: rows,
    total: count,
    page: safePage,
    limit: safeLimit,
  };
}

async function getMemberByIdService(memberId) {
  const member = await Member.findByPk(memberId, {
    include: [
      {
        model: Subscription,
        as: 'subscriptions',
        separate: true,
        order: [['subscription_id', 'DESC']],
      },
      {
        model: Payment,
        as: 'payments',
        separate: true,
        order: [['payment_id', 'DESC']],
      },
    ],
  });

  if (!member) {
    const err = new Error('Member not found.');
    err.statusCode = 404;
    throw err;
  }

  return member;
}

async function updateMemberProfileService(memberId, input = {}) {
  const tx = await sequelize.transaction();
  try {
    const member = await Member.findByPk(memberId, { transaction: tx });
    if (!member) {
      const err = new Error('Member not found.');
      err.statusCode = 404;
      throw err;
    }

    const updates = {
      updated_at: new Date(),
    };

    if (input.full_name !== undefined) {
      const cleanName = normalizeEmptyToNull(input.full_name);
      if (!cleanName) {
        const err = new Error('full_name cannot be empty.');
        err.statusCode = 400;
        throw err;
      }
      if (member.full_name && member.full_name !== cleanName) {
        const prevNames = new Set(
          Array.isArray(member.previous_names) ? member.previous_names : []
        );
        prevNames.add(member.full_name);
        updates.previous_names = Array.from(prevNames);
      }
      updates.full_name = cleanName;
    }

    if (input.phone !== undefined) {
      const cleanPhone = normalizeEmptyToNull(input.phone);
      if (!cleanPhone) {
        const err = new Error('phone cannot be empty.');
        err.statusCode = 400;
        throw err;
      }
      if (member.phone && member.phone !== cleanPhone) {
        const prevPhones = new Set(
          Array.isArray(member.previous_phones) ? member.previous_phones : []
        );
        prevPhones.add(member.phone);
        updates.previous_phones = Array.from(prevPhones);
      }
      updates.phone = cleanPhone;
    }

    if (input.email !== undefined) {
      updates.email = normalizeEmptyToNull(input.email);
    }

    if (input.image !== undefined || input.profile_image_url !== undefined) {
      const rawImg =
        input.image !== undefined ? input.image : input.profile_image_url;
      updates.image = normalizeEmptyToNull(rawImg);
    }

    if (input.updated_by !== undefined) {
      updates.updated_by = normalizeEmptyToNull(input.updated_by);
    }

    if (input.status !== undefined) {
      const nextStatus = String(input.status).toLowerCase();
      if (!ALLOWED_STATUSES.includes(nextStatus)) {
        const err = new Error('Invalid member status.');
        err.statusCode = 400;
        throw err;
      }
      updates.status = nextStatus;
    }

    await member.update(updates, { transaction: tx });
    await tx.commit();
    return member;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function updateMemberStatusService(memberId, status) {
  const nextStatus = String(status || '').toLowerCase();
  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    const err = new Error(
      `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const member = await Member.findByPk(memberId);
  if (!member) {
    const err = new Error('Member not found.');
    err.statusCode = 404;
    throw err;
  }

  await member.update({ status: nextStatus, updated_at: new Date() });
  return member;
}

module.exports = {
  listMembersService,
  getMemberByIdService,
  updateMemberProfileService,
  updateMemberStatusService,
};