"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Trainer",
    {
      trainerId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: "trainer_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      staffId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: "staff_id",
        allowNull: false,
        unique: "trainers_staff_id_unique",
      },
      specialty: { type: DataTypes.STRING(255), allowNull: true },
      sessionRate: {
        type: DataTypes.DECIMAL(12, 2),
        field: "session_rate",
        allowNull: true,
      },
      bio: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "Active",
        validate: { isIn: [["Active", "Inactive"]] },
      },
      createdAt: {
        type: DataTypes.DATE(3),
        field: "created_at",
        allowNull: false,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
      updatedAt: {
        type: DataTypes.DATE(3),
        field: "updated_at",
        allowNull: false,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
    },
    { tableName: "trainers", timestamps: false },
  );
