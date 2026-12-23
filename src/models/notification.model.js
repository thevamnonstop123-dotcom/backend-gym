"use strict";
module.exports = (s, D) =>
  s.define(
    "Notification",
    {
      notificationId: {
        type: D.BIGINT.UNSIGNED,
        field: "notification_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      category: {
        type: D.ENUM("stripe", "announcement", "report", "class_timetable", "subscription", "payment", "booking"),
        allowNull: false,
      },
      sourceModule: {
        type: D.STRING(50),
        field: "source_module",
        allowNull: false,
      },
      targetRole: {
        type: D.STRING(40),
        field: "target_role",
        allowNull: true,
      },
      createdByUserId: {
        type: D.INTEGER.UNSIGNED,
        field: "created_by_user_id",
        allowNull: true,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: true,
      },
      subscriptionId: {
        type: D.BIGINT.UNSIGNED,
        field: "subscription_id",
        allowNull: true,
      },
      reportId: {
        type: D.BIGINT.UNSIGNED,
        field: "report_id",
        allowNull: true,
      },
      relatedClassId: {
        type: D.INTEGER.UNSIGNED,
        field: "related_class_id",
        allowNull: true,
      },
      eventKey: { type: D.STRING(191), field: "event_key", allowNull: true },
      archivedAt: { type: D.DATE(3), field: "archived_at", allowNull: true },
      type: { type: D.STRING(60), allowNull: false },
      title: { type: D.STRING(150), allowNull: false },
      message: { type: D.TEXT, allowNull: false },
      status: {
        type: D.ENUM("unread", "read"),
        allowNull: false,
        defaultValue: "unread",
      },
      createdAt: {
        type: D.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "notifications", timestamps: false },
  );
