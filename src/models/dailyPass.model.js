'use strict';

module.exports = (sequelize, DataTypes) => {
  const DailyPass = sequelize.define(
    'DailyPass',
    {
      daily_pass_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      tier: {
        type: DataTypes.ENUM('express', 'standard', 'premium'),
        allowNull: false,
        unique: true,
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK',
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      effective_from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      effective_to: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'daily_passes',
      timestamps: false,
    }
  );

  DailyPass.associate = (models) => {
    DailyPass.hasMany(models.Payment, {
      foreignKey: 'daily_pass_id',
      as: 'payments',
    });
  };

  return DailyPass;
};