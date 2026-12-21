'use strict';

module.exports = (sequelize, DataTypes) => {
  const GymClass = sequelize.define(
    'GymClass',
    {
      class_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      trainer_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      created_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      starts_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      ends_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      capacity: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('scheduled', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'scheduled',
      },
      location: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      booked_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      updated_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
    },
    {
      tableName: 'gym_classes',
      timestamps: false,
    }
  );

  GymClass.associate = (models) => {
    GymClass.belongsTo(models.Trainer, { foreignKey: 'trainer_id', as: 'trainer' });
    GymClass.belongsTo(models.User, { foreignKey: 'created_by', as: 'creator' });
    GymClass.hasMany(models.ClassBooking, { foreignKey: 'class_id', as: 'bookings' });
    GymClass.hasMany(models.ClassAttendance, { foreignKey: 'class_id', as: 'attendances' });
    GymClass.hasMany(models.StaffReport, { foreignKey: 'related_class_id', as: 'reports' });
    GymClass.hasMany(models.Notification, { foreignKey: 'related_class_id', as: 'notifications' });
  };

  return GymClass;
};