'use strict';

const { Op } = require('sequelize');
const { safeId } = require('../../utils/numeric-contract');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

class EquipmentNotFoundError extends Error {
  constructor() {
    super('The equipment record was not found.');
    this.status = 404;
    this.code = 'EQUIPMENT_NOT_FOUND';
    markSafeApplicationError(this);
  }
}

function unavailableError(code, message) {
  return class extends Error {
    constructor() {
      super(message);
      this.status = 500;
      this.code = code;
      markSafeApplicationError(this);
    }
  };
}

const EquipmentReadUnavailableError = unavailableError(
  'EQUIPMENT_READ_UNAVAILABLE',
  'Unable to retrieve equipment records. Please try again later.'
);
const EquipmentCreateUnavailableError = unavailableError(
  'EQUIPMENT_CREATE_UNAVAILABLE',
  'Unable to create the equipment record. Please try again later.'
);
const EquipmentUpdateUnavailableError = unavailableError(
  'EQUIPMENT_UPDATE_UNAVAILABLE',
  'Unable to update the equipment record. Please try again later.'
);
const EquipmentDeleteUnavailableError = unavailableError(
  'EQUIPMENT_DELETE_UNAVAILABLE',
  'Unable to delete the equipment record. Please try again later.'
);

function getDependencies(overrides) {
  return { models: overrides.models || require('../../models') };
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

// The BIGINT primary key is returned as a string by the shared mysql2 settings
// (bigNumberStrings), so it is converted here to give the API a numeric id.
function safeEquipment(equipment) {
  return {
    equipmentId: safeId(equipment.equipmentId),
    name: equipment.name,
    quantity: equipment.quantity,
    conditionStatus: equipment.conditionStatus,
    lastMaintenanceOn: equipment.lastMaintenanceOn ?? null,
    nextMaintenanceOn: equipment.nextMaintenanceOn ?? null,
    notes: equipment.notes ?? null,
    createdAt: equipment.createdAt,
    updatedAt: equipment.updatedAt
  };
}

function buildListWhere({ search, condition }) {
  const conditions = [];
  if (condition) {
    conditions.push({ conditionStatus: condition });
  }
  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`;
    conditions.push({
      [Op.or]: [{ name: { [Op.like]: pattern } }, { notes: { [Op.like]: pattern } }]
    });
  }
  if (conditions.length === 0) {
    return undefined;
  }
  return conditions.length === 1 ? conditions[0] : { [Op.and]: conditions };
}

async function listEquipment(query, overrides = {}) {
  const { Equipment } = getDependencies(overrides).models;

  try {
    const result = await Equipment.findAndCountAll({
      where: buildListWhere(query),
      order: [['name', 'ASC'], ['equipmentId', 'ASC']],
      limit: query.limit,
      offset: (query.page - 1) * query.limit
    });

    return {
      equipment: result.rows.map(safeEquipment),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.count,
        totalPages: result.count === 0 ? 0 : Math.ceil(result.count / query.limit)
      }
    };
  } catch (_error) {
    throw new EquipmentReadUnavailableError();
  }
}

async function getEquipmentById(equipmentId, overrides = {}) {
  const { Equipment } = getDependencies(overrides).models;

  let equipment;
  try {
    equipment = await Equipment.findByPk(equipmentId);
  } catch (_error) {
    throw new EquipmentReadUnavailableError();
  }
  if (!equipment) {
    throw new EquipmentNotFoundError();
  }
  try {
    return safeEquipment(equipment);
  } catch (_error) {
    throw new EquipmentReadUnavailableError();
  }
}

async function createEquipment(values, overrides = {}) {
  const { Equipment } = getDependencies(overrides).models;

  try {
    return await getDependencies(overrides).models.sequelize.transaction(async (transaction) => {
      const created = await Equipment.create(values, { transaction });
      await created.reload({ transaction });
      return safeEquipment(created);
    });
  } catch (_error) {
    throw new EquipmentCreateUnavailableError();
  }
}

async function updateEquipment(equipmentId, values, overrides = {}) {
  const { Equipment } = getDependencies(overrides).models;

  try {
    const equipment = await Equipment.findByPk(equipmentId);
    if (!equipment) {
      throw new EquipmentNotFoundError();
    }
    await equipment.update({ ...values, updatedAt: new Date() });
    return safeEquipment(equipment);
  } catch (error) {
    if (error instanceof EquipmentNotFoundError) {
      throw error;
    }
    throw new EquipmentUpdateUnavailableError();
  }
}

async function deleteEquipment(equipmentId, overrides = {}) {
  const { Equipment } = getDependencies(overrides).models;

  try {
    const equipment = await Equipment.findByPk(equipmentId);
    if (!equipment) {
      throw new EquipmentNotFoundError();
    }
    await equipment.destroy();
  } catch (error) {
    if (error instanceof EquipmentNotFoundError) {
      throw error;
    }
    throw new EquipmentDeleteUnavailableError();
  }
}

module.exports = {
  EquipmentCreateUnavailableError,
  EquipmentDeleteUnavailableError,
  EquipmentNotFoundError,
  EquipmentReadUnavailableError,
  EquipmentUpdateUnavailableError,
  createEquipment,
  deleteEquipment,
  getEquipmentById,
  listEquipment,
  updateEquipment
};