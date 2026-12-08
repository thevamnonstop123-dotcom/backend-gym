"use strict";
module.exports = (s, D) =>
  s.define(
    "GymMemberAttendance",
    {
      attendanceId: {
        type: D.BIGINT.UNSIGNED,
        field: "attendance_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: false,
      },
      checkedInBy: {
        type: D.INTEGER.UNSIGNED,
        field: "checked_in_by",
        allowNull: false,
      },
      checkedOutBy: {
        type: D.INTEGER.UNSIGNED,
        field: "checked_out_by",
        allowNull: true,
      },
      checkInAt: { type: D.DATE(3), field: "check_in_at", allowNull: false },
      checkOutAt: { type: D.DATE(3), field: "check_out_at", allowNull: true },
    },
    { tableName: "gym_member_attendances", timestamps: false },
  );
