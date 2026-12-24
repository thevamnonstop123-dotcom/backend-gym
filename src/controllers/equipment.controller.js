'use strict';

const {
  createEquipment: createEquipmentRecord,
  deleteEquipment: deleteEquipmentRecord,
  getEquipmentById: getEquipmentRecord,
  listEquipment: listEquipmentRecords,
  updateEquipment: updateEquipmentRecord
} = require('../services/equipment/equipment.service');

function createListEquipmentHandler(service) {
  return async function listEquipment(req, res, next) {
    try {
      res.status(200).json({ data: await service(req.validated.query) });
    } catch (error) {
      next(error);
    }
  };
}

function createGetEquipmentHandler(service) {
  return async function getEquipment(req, res, next) {
    try {
      const equipment = await service(req.validated.params.equipmentId);
      res.status(200).json({ data: { equipment } });
    } catch (error) {
      next(error);
    }
  };
}

function createCreateEquipmentHandler(service) {
  return async function createEquipment(req, res, next) {
    try {
      const equipment = await service(req.validated.body);
      res.status(201).json({ data: { equipment } });
    } catch (error) {
      next(error);
    }
  };
}

function createUpdateEquipmentHandler(service) {
  return async function updateEquipment(req, res, next) {
    try {
      const equipment = await service(req.validated.params.equipmentId, req.validated.body);
      res.status(200).json({ data: { equipment } });
    } catch (error) {
      next(error);
    }
  };
}

function createDeleteEquipmentHandler(service) {
  return async function deleteEquipment(req, res, next) {
    try {
      await service(req.validated.params.equipmentId);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createCreateEquipmentHandler,
  createDeleteEquipmentHandler,
  createGetEquipmentHandler,
  createListEquipmentHandler,
  createUpdateEquipmentHandler,
  createEquipment: createCreateEquipmentHandler(createEquipmentRecord),
  deleteEquipment: createDeleteEquipmentHandler(deleteEquipmentRecord),
  getEquipment: createGetEquipmentHandler(getEquipmentRecord),
  listEquipment: createListEquipmentHandler(listEquipmentRecords),
  updateEquipment: createUpdateEquipmentHandler(updateEquipmentRecord)
};