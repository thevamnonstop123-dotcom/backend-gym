'use strict';

module.exports = function initializeGymMemberAttendance(sequelize, DataTypes) {
  return sequelize.define(
    'GymMemberAttendance',
    {
      attendanceId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'attendance_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: false
      },
      checkedInBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'checked_in_by',
        allowNull: false
      },
      checkedOutBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'checked_out_by',
        allowNull: true
      },
      checkInAt: {
        type: DataTypes.DATE(3),
        field: 'check_in_at',
        allowNull: false
      },
      checkOutAt: {
        type: DataTypes.DATE(3),
        field: 'check_out_at',
        allowNull: true
      }
    },
    {
      tableName: 'gym_member_attendances',
      timestamps: false
    }
  );
};