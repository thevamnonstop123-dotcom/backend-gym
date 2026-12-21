'use strict';

module.exports = (sequelize, DataTypes) => {
  const ClassAttendance = sequelize.define(
    'ClassAttendance',
    {
      class_attendance_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      attendance_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      class_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      guest_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      booking_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
        unique: true,
      },
      checked_in_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('attended', 'missed', 'cancelled'),
        allowNull: false,
        defaultValue: 'attended',
      },
      recorded_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
    },
    {
      tableName: 'class_attendance',
      timestamps: false,
    }
  );

  ClassAttendance.associate = (models) => {
    ClassAttendance.belongsTo(models.GymClass, { foreignKey: 'class_id', as: 'gymClass' });
    ClassAttendance.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    ClassAttendance.belongsTo(models.Guest, { foreignKey: 'guest_id', as: 'guest' });
    ClassAttendance.belongsTo(models.ClassBooking, { foreignKey: 'booking_id', as: 'booking' });
    ClassAttendance.belongsTo(models.User, { foreignKey: 'recorded_by', as: 'recordedByUser' });
  };

  return ClassAttendance;
};