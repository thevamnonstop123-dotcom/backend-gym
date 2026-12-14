"use strict";
module.exports = (s, D) =>
  s.define(
    "StaffWorkAttendance",
    {
      staffWorkAttendanceId: {
        type: D.BIGINT.UNSIGNED,
        field: "staff_work_attendance_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      staffId: {
        type: D.INTEGER.UNSIGNED,
        field: "staff_id",
        allowNull: false,
      },
      date: { type: D.DATEONLY, allowNull: false },
      scheduledIn: { type: D.TIME, field: "scheduled_in", allowNull: false },
      scheduledOut: { type: D.TIME, field: "scheduled_out", allowNull: false },
      actualIn: { type: D.DATE(3), field: "actual_in", allowNull: true },
      actualOut: { type: D.DATE(3), field: "actual_out", allowNull: true },
      status: { type: D.ENUM("present", "late", "absent"), allowNull: false },
      notes: { type: D.TEXT, allowNull: true },
      recordedBy: {
        type: D.INTEGER.UNSIGNED,
        field: "recorded_by",
        allowNull: false,
      },
    },
    { tableName: "staff_work_attendance", timestamps: false },
  );
