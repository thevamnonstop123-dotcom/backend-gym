"use strict";
module.exports = (s, D) =>
  s.define(
    "StaffReport",
    {
      reportId: {
        type: D.BIGINT.UNSIGNED,
        field: "report_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      submittedByUserId: {
        type: D.INTEGER.UNSIGNED,
        field: "submitted_by_user_id",
        allowNull: false,
      },
      reportType: {
        type: D.ENUM(
          "class_timetable",
          "attendance",
          "expense",
          "incident",
          "general",
        ),
        field: "report_type",
        allowNull: false,
      },
      relatedClassId: {
        type: D.INTEGER.UNSIGNED,
        field: "related_class_id",
        allowNull: true,
      },
      title: { type: D.STRING(160), allowNull: false },
      content: { type: D.TEXT, allowNull: false },
      status: {
        type: D.ENUM("submitted", "reviewed", "confirmed", "rejected"),
        allowNull: false,
        defaultValue: "submitted",
      },
      reviewedByUserId: {
        type: D.INTEGER.UNSIGNED,
        field: "reviewed_by_user_id",
        allowNull: true,
      },
      reviewedAt: { type: D.DATE(3), field: "reviewed_at", allowNull: true },
      createdAt: {
        type: D.DATE(3),
        field: "created_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP(3)"),
      },
      updatedAt: {
        type: D.DATE(3),
        field: "updated_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP(3)"),
      },
    },
    { tableName: "staff_reports", timestamps: false },
  );
