'use strict';

module.exports = function initializeClassAttendance(sequelize, DataTypes) {
  return sequelize.define(
    'ClassAttendance',
    {
      classAttendanceId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'class_attendance_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      attendanceDate: {
        type: DataTypes.DATEONLY,
        field: 'attendance_date',
        allowNull: false
      },
      classId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'class_id',
        allowNull: false
      },
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: true
      },
      guestName: {
        type: DataTypes.STRING(120),
        field: 'guest_name',
        allowNull: true
      },
      guestPhone: {
        type: DataTypes.STRING(30),
        field: 'guest_phone',
        allowNull: true
      },
      bookingId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'booking_id',
        allowNull: true
      },
      checkedInAt: {
        type: DataTypes.DATE(3),
        field: 'checked_in_at',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('attended', 'missed', 'cancelled'),
        allowNull: false,
        defaultValue: 'attended'
      },
      recordedBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'recorded_by',
        allowNull: false
      }
    },
    {
      tableName: 'class_attendance',
      timestamps: false
    }
  );
};