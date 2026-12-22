"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "MembershipSettings",
    {
      id: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
      },
      registration_fee: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: "30000.00",
      },
    },
    { tableName: "membership_settings", timestamps: false },
  );
