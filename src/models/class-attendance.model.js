"use strict";
module.exports = (s, D) =>
  s.define(
    "ClassAttendance",
    {
      classAttendanceId: {
        type: D.BIGINT.UNSIGNED,
        field: "class_attendance_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      attendanceDate: {
        type: D.DATEONLY,
        field: "attendance_date",
        allowNull: false,
      },
      classId: {
        type: D.INTEGER.UNSIGNED,
        field: "class_id",
        allowNull: false,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: true,
      },
      guestId: { type: D.BIGINT.UNSIGNED, field: "guest_id", allowNull: true },
      bookingId: {
        type: D.BIGINT.UNSIGNED,
        field: "booking_id",
        allowNull: true,
        unique: "class_attendance_booking_id_unique",
      },
      checkedInAt: { type: D.DATE(3), field: "checked_in_at", allowNull: true },
      status: {
        type: D.ENUM("attended", "missed", "cancelled"),
        allowNull: false,
      },
      recordedBy: {
        type: D.INTEGER.UNSIGNED,
        field: "recorded_by",
        allowNull: false,
      },
    },
    { tableName: "class_attendance", timestamps: false },
  );
