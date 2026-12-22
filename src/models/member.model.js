"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Member",
    {
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      member_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: "members_member_code_unique",
      },
      full_name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      image: { type: DataTypes.TEXT("long"), allowNull: true },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: "members_email_unique",
      },
      phone: { type: DataTypes.STRING(30), allowNull: false },
      stripe_customer_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: "members_stripe_customer_id_unique",
      },
      status: {
        type: DataTypes.ENUM("active", "inactive", "blocked"),
        allowNull: false,
        defaultValue: "active",
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      previous_names: {
        type: DataTypes.JSON,
        allowNull: true },
      previous_phones: {
        type: DataTypes.JSON,
        allowNull: true },
      updated_by: {
        type: DataTypes.STRING(50),
        allowNull: true },
        credit_balance: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
    },
    { tableName: "members", timestamps: false },
    
  );
