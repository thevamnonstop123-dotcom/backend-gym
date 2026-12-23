"use strict";
module.exports = (s, D) =>
  s.define(
    "NotificationRecipient",
    {
      notificationRecipientId: {
        type: D.BIGINT.UNSIGNED,
        field: "notification_recipient_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      notificationId: {
        type: D.BIGINT.UNSIGNED,
        field: "notification_id",
        allowNull: false,
      },
      recipientUserId: {
        type: D.INTEGER.UNSIGNED,
        field: "recipient_user_id",
        allowNull: false,
      },
      status: {
        type: D.ENUM("unread", "read"),
        allowNull: false,
        defaultValue: "unread",
      },
      readAt: { type: D.DATE(3), field: "read_at", allowNull: true },
    },
    {
      tableName: "notification_recipients",
      timestamps: false,
      indexes: [
        { fields: ["recipient_user_id", "status", "notification_id"], name: "notification_recipients_user_status_notification" },
        {
          unique: true,
          fields: ["notification_id", "recipient_user_id"],
          name: "notification_recipients_notification_user_unique",
        },
      ],
    },
  );
