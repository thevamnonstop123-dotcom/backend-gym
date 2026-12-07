'use strict';

module.exports = function initializeDailyPass(sequelize, DataTypes) {
  return sequelize.define(
    'DailyPass',
    {
      dailyPassId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'daily_pass_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      tier: {
        type: DataTypes.ENUM('express', 'standard', 'premium'),
        allowNull: false,
        unique: true
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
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
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      }
    },
    {
      tableName: 'daily_passes',
      timestamps: false
    }
  );
};