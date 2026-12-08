"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "DailyPass",
    {
      dailyPassId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "daily_pass_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      tier: {
        type: DataTypes.ENUM("express", "standard", "premium"),
        allowNull: false,
        unique: "daily_passes_tier_unique",
      },
      price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      currency: { type: DataTypes.STRING(10), allowNull: false },
      facilities: { type: DataTypes.JSON, allowNull: true },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "inactive",
      },
      createdAt: {
        type: DataTypes.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "daily_passes", timestamps: false },
  );
