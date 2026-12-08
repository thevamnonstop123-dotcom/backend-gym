"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "MembershipPlan",
    {
      planId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "plan_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      name: { type: DataTypes.STRING(100), allowNull: false },
      tier: { type: DataTypes.STRING(50), allowNull: true },
      durationMonths: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: "duration_months",
        allowNull: false,
      },
      price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      registrationFee: {
        type: DataTypes.DECIMAL(12, 2),
        field: "registration_fee",
        allowNull: false,
        defaultValue: "0.00",
      },
      facilities: { type: DataTypes.JSON, allowNull: true },
      currency: { type: DataTypes.STRING(10), allowNull: false },
      stripePriceId: {
        type: DataTypes.STRING(100),
        field: "stripe_price_id",
        allowNull: true,
      },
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
    { tableName: "membership_plans", timestamps: false },
  );
