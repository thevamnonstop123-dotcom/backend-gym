'use strict';

module.exports = (sequelize, DataTypes) => {
  const DailyPass = sequelize.define(
    'DailyPass',
    {
      dailyPassId: {
        type: DataTypes.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
        field: 'daily_pass_id'
      },
      tier: {
        type: DataTypes.ENUM('express', 'standard', 'premium'),
        allowNull: false,
        unique: true
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      announced: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'created_at'
      }
    },
    {
      tableName: 'daily_passes',
      timestamps: false
    }
  );

  return DailyPass;
};