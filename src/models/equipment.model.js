"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Equipment",
    {
      equipmentId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "equipment_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      quantity: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      conditionStatus: {
        type: DataTypes.ENUM("Good", "NeedsRepair", "OutOfService"),
        field: "condition_status",
        allowNull: false,
      },
      lastMaintenanceOn: {
        type: DataTypes.DATEONLY,
        field: "last_maintenance_on",
        allowNull: true,
      },
      nextMaintenanceOn: {
        type: DataTypes.DATEONLY,
        field: "next_maintenance_on",
        allowNull: true,
      },
      notes: { type: DataTypes.TEXT, allowNull: true },
      createdAt: {
        type: DataTypes.DATE,
        field: "created_at",
        allowNull: false,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: "updated_at",
        allowNull: false,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "equipment", timestamps: false },
  );
