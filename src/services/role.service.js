'use strict';

const ROLES = require('../constants/rbac/roles');

async function listSystemRoles(overrides = {}) {
  const { Role } = overrides.models || require('../models');
  return Role.findAll({
    where: { name: Object.values(ROLES) },
    attributes: ['roleId', 'name'],
    order: [['name', 'ASC']]
  });
}

module.exports = { listSystemRoles };
