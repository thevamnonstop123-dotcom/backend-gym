
'use strict';

module.exports = function initializeGymClass(sequelize, DataTypes) {
  return sequelize.define(
    'GymClass',
    {
      classId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'class_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      trainerId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'trainer_id',
        allowNull: false
      },
      createdBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'created_by',
        allowNull: false
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      startsAt: {
        type: DataTypes.DATE(3),
        field: 'starts_at',
        allowNull: false
      },
      endsAt: {
        type: DataTypes.DATE(3),
        field: 'ends_at',
        allowNull: false
      },
      capacity: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 20
      },
      status: {
        type: DataTypes.ENUM('scheduled', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'scheduled'
      },
      location: {
        type: DataTypes.STRING(100),
        allowNull: true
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
      tableName: 'gym_classes',
      timestamps: true,
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  );
};
