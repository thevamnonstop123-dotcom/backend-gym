'use strict';

const { listSystemRoles } = require('../services/role.service');

async function listRoles(_req, res, next) {
  try {
    const roles = await listSystemRoles();
    res.status(200).json({ data: { roles } });
  } catch (error) {
    next(error);
  }
}

module.exports = { listRoles };
