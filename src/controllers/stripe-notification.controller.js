'use strict';

const { Notification } = require('../models');

async function list(req, res, next) {
  try {
    const targetRole = String(req.user.role.name).toLowerCase();
    const data = await Notification.findAll({
      where: {
        category: 'stripe',
        targetRole,
      },
      order: [['createdAt', 'DESC']],
    });
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { list };
