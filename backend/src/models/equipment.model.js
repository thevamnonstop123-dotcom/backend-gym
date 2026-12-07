'use strict';

module.exports = function initializeEquipment(sequelize, DataTypes) {
  return sequelize.define(
    'Equipment',
    {
      equipmentId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'equipment_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      quantity: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      conditionStatus: {
        type: DataTypes.ENUM('Good', 'NeedsRepair', 'OutOfService'),
        field: 'condition_status',
        allowNull: false,
        defaultValue: 'Good'
      },
      lastMaintenanceOn: {
        type: DataTypes.DATEONLY,
        field: 'last_maintenance_on',
        allowNull: true
      },
      nextMaintenanceOn: {
        type: DataTypes.DATEONLY,
        field: 'next_maintenance_on',
        allowNull: true
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: false
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: 'updated_at',
        allowNull: false
      }
    },
    {
      tableName: 'equipment',
      timestamps: false
    }
  );
};