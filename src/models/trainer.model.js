'use strict';

module.exports = function initializeTrainer(sequelize, DataTypes) {
  return sequelize.define(
    'Trainer',
    {
      trainerId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'trainer_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      staffId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'staff_id',
        allowNull: false,
        unique: true
      },
      specialty: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      sessionRate: {
        type: DataTypes.DECIMAL(12, 2),
        field: 'session_rate',
        allowNull: false,
        defaultValue: 0.0
      },
      bio: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'Active'
      },
      createdAt: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false
      },
      updatedAt: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false
      }
    },
    {
      tableName: 'trainers',
      timestamps: false
    }
  );
};