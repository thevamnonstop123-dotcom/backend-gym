"use strict";
const { Op, col, where: sqlWhere } = require("sequelize");
const { markSafeApplicationError } = require("../utils/safe-error-log");
function error(status, code, message) {
  const e = new Error(message);
  e.status = status;
  e.code = code;
  return markSafeApplicationError(e);
}
const notFound = () =>
  error(404, "TRAINER_NOT_FOUND", "Trainer record not found.");
function dependencies(overrides) {
  return overrides.models || require("../models");
}
function includeStaff(Staff, actor) {
  return {
    model: Staff,
    as: "staff",
    attributes: ["staffId", "fullName", "phone", "contactEmail"],
    required: true,
    ...(actor?.role?.name === "Trainer"
      ? { where: { userId: actor.userId } }
      : {}),
  };
}
function serialize(row) {
  return {
    trainerId: row.trainerId,
    staffId: row.staffId,
    fullName: row.staff.fullName,
    phone: row.staff.phone ?? null,
    email: row.staff.contactEmail ?? null,
    specialty: row.specialty ?? null,
    sessionRate: row.sessionRate,
    bio: row.bio ?? null,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
async function listTrainers(query, actor, overrides = {}) {
  const { Trainer, Staff } = dependencies(overrides);
  const where = {};
  if (query.status) where.status = query.status;
  if (query.search) {
    const value = `%${query.search.replace(/[\\%_]/g, "\\$&")}%`;
    where[Op.or] = [
      sqlWhere(col("staff.full_name"), { [Op.like]: value }),
      { specialty: { [Op.like]: value } },
    ];
  }
  const result = await Trainer.findAndCountAll({
    where,
    include: [includeStaff(Staff, actor)],
    order: [["trainerId", "ASC"]],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
    distinct: true,
  });
  return {
    trainers: result.rows.map(serialize),
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.count,
      totalPages: Math.ceil(result.count / query.limit),
    },
  };
}
async function getTrainerById(id, actor, overrides = {}) {
  const { Trainer, Staff } = dependencies(overrides);
  const row = await Trainer.findOne({
    where: { trainerId: id },
    include: [includeStaff(Staff, actor)],
  });
  if (!row) throw notFound();
  return serialize(row);
}
async function createTrainer(values, overrides = {}) {
  const { Trainer, Staff, sequelize } = dependencies(overrides);
  try {
    return await sequelize.transaction(async (transaction) => {
      const staff = await Staff.findByPk(values.staffId, {
        transaction,
        lock: transaction.LOCK?.UPDATE,
      });
      if (!staff)
        throw error(404, "STAFF_NOT_FOUND", "Staff record not found.");
      const now = new Date();
      const row = await Trainer.create(
        { ...values, createdAt: now, updatedAt: now },
        { transaction },
      );
      await row.reload({ transaction, include: [includeStaff(Staff)] });
      return serialize(row);
    });
  } catch (e) {
    if (e.name === "SequelizeUniqueConstraintError")
      throw error(
        409,
        "TRAINER_STAFF_CONFLICT",
        "This staff member already has a trainer profile.",
      );
    if (e.name === "SequelizeForeignKeyConstraintError")
      throw error(
        409,
        "STAFF_LINK_CONFLICT",
        "Staff linkage could not be completed.",
      );
    throw e;
  }
}
async function updateTrainer(id, values, overrides = {}) {
  const { Trainer, Staff, sequelize } = dependencies(overrides);
  return sequelize.transaction(async (transaction) => {
    const row = await Trainer.findByPk(id, {
      transaction,
      lock: transaction.LOCK?.UPDATE,
    });
    if (!row) throw notFound();
    await row.update({ ...values, updatedAt: new Date() }, { transaction });
    await row.reload({ transaction, include: [includeStaff(Staff)] });
    return serialize(row);
  });
}
async function deleteTrainer(id, overrides = {}) {
  const { Trainer } = dependencies(overrides);
  const row = await Trainer.findByPk(id);
  if (!row) throw notFound();
  try {
    await row.destroy();
  } catch (e) {
    if (e.name === "SequelizeForeignKeyConstraintError")
      throw error(
        409,
        "TRAINER_IN_USE",
        "This trainer is linked to class records and cannot be deleted.",
      );
    throw e;
  }
}
module.exports = {
  listTrainers,
  getTrainerById,
  createTrainer,
  updateTrainer,
  deleteTrainer,
};
