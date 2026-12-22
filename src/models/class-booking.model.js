'use strict';

module.exports = function initializeClassBooking(sequelize, DataTypes) {
  return sequelize.define(
    'ClassBooking',
    {
      bookingId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'booking_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      classId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'class_id',
        allowNull: false
      },
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: false
      },
      bookedBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'booked_by',
        allowNull: false
      },
      status: {
        type: DataTypes.ENUM('booked', 'cancelled', 'no_show'),
        allowNull: false,
        defaultValue: 'booked'
      },
      bookedAt: {
        type: DataTypes.DATE(3),
        field: 'booked_at',
        allowNull: false
      },
      cancelledAt: {
        type: DataTypes.DATE(3),
        field: 'cancelled_at',
        allowNull: true
      },
      cancelledBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'cancelled_by',
        allowNull: true
      }
    },
    {
      tableName: 'class_bookings',
      timestamps: false
    }
  );
};