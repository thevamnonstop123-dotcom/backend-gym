'use strict';

module.exports = (sequelize, DataTypes) => {
  const ClassBooking = sequelize.define(
    'ClassBooking',
    {
      booking_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      class_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      booked_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('booked', 'cancelled', 'no_show'),
        allowNull: false,
        defaultValue: 'booked',
      },
      booked_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      cancelled_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      cancelled_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
    },
    {
      tableName: 'class_bookings',
      timestamps: false,
    }
  );

  ClassBooking.associate = (models) => {
    ClassBooking.belongsTo(models.GymClass, { foreignKey: 'class_id', as: 'gymClass' });
    ClassBooking.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    ClassBooking.belongsTo(models.User, { foreignKey: 'booked_by', as: 'bookedByUser' });
    ClassBooking.belongsTo(models.User, { foreignKey: 'cancelled_by', as: 'cancelledByUser' });
    ClassBooking.hasOne(models.ClassAttendance, { foreignKey: 'booking_id', as: 'attendance' });
  };

  return ClassBooking;
};