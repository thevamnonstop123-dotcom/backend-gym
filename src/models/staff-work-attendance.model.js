'use strict';

module.exports = function initializeStaffWorkAttendance(sequelize, DataTypes) {
  return sequelize.define(
    'StaffWorkAttendance',
    {
      staffWorkAttendanceId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'staff_work_attendance_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      staffId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'staff_id',
        allowNull: false
      },
      date: {
        type: DataTypes.DATEONLY,
        allowNull: false
      },
      scheduledIn: {
        type: DataTypes.TIME,
        field: 'scheduled_in',
        allowNull: false
      },
      scheduledOut: {
        type: DataTypes.TIME,
        field: 'scheduled_out',
        allowNull: false
      },
      actualIn: {
        type: DataTypes.DATE(3),
        field: 'actual_in',
        allowNull: true
      },
      actualOut: {
        type: DataTypes.DATE(3),
        field: 'actual_out',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('present', 'late', 'absent'),
        allowNull: false,
        defaultValue: 'present'
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      recordedBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'recorded_by',
        allowNull: false
      }
    },
    {
      tableName: 'staff_work_attendance',
      timestamps: false
    }
  );
};