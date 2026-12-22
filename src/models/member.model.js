"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Member",
    {
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      memberCode: {
        type: DataTypes.STRING(30),
        field: "member_code",
        allowNull: false,
        unique: "members_member_code_unique",
      },
      fullName: {
        type: DataTypes.STRING(120),
        field: "full_name",
        allowNull: false,
      },
      image: { type: DataTypes.STRING(255), allowNull: true },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: "members_email_unique",
      },
      phone: { type: DataTypes.STRING(30), allowNull: false },
      stripeCustomerId: {
        type: DataTypes.STRING(100),
        field: "stripe_customer_id",
        allowNull: true,
        unique: "members_stripe_customer_id_unique",
      },
      status: {
        type: DataTypes.ENUM("active", "inactive", "blocked"),
        allowNull: false,
        defaultValue: "active",
      },
      createdAt: {
        type: DataTypes.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: "updated_at",
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "members", timestamps: false },
  );
