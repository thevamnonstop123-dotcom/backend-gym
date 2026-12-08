'use strict';

module.exports = (sequelize, DataTypes) => {
  const Equipment = sequelize.define(
    'Equipment',
    {
      equipment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      condition_status: {
        type: DataTypes.ENUM('Good', 'NeedsRepair', 'OutOfService'),
        allowNull: false,
        defaultValue: 'Good',
      },
      last_maintenance_on: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      next_maintenance_on: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      tableName: 'equipment',
      timestamps: false,
    }
  );

  Equipment.associate = () => {};

  return Equipment;
};