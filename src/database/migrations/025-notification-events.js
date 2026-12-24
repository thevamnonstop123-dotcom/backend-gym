"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("notifications", "event_key", {
      type: Sequelize.STRING(191),
      allowNull: true,
    });
    await queryInterface.addColumn("notifications", "archived_at", {
      type: Sequelize.DATE(3),
      allowNull: true,
    });
    await queryInterface.changeColumn("notifications", "target_role", {
      type: Sequelize.STRING(40),
      allowNull: true,
    });
    await queryInterface.changeColumn("notifications", "category", {
      type: Sequelize.ENUM(
        "stripe",
        "announcement",
        "report",
        "class_timetable",
        "subscription",
        "payment",
        "booking",
      ),
      allowNull: false,
    });
    await queryInterface.addIndex("notifications", ["event_key"], {
      unique: true,
      name: "notifications_event_key_unique",
    });
    await queryInterface.addIndex(
      "notification_recipients",
      ["recipient_user_id", "status", "notification_id"],
      { name: "notification_recipients_user_status_notification" },
    );
    // A recipient-less marker records one durable activation instant shared by all processes.
    await queryInterface.bulkInsert("notifications", [
      {
        category: "subscription",
        source_module: "notification_system",
        target_role: null,
        type: "activation_marker",
        title: "Notification activation",
        message: "Internal activation marker",
        event_key: "notification:activation:v1",
        created_at: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
    ]);
  },
  async down() {
    throw new Error(
      "Notification event migration is forward-only to preserve notification history.",
    );
  },
};
