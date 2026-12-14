"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "staff_reports",
      {
        report_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        submitted_by_user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
        },
        report_type: {
          type: Sequelize.ENUM(
            "class_timetable",
            "attendance",
            "expense",
            "incident",
            "general",
          ),
          allowNull: false,
        },
        related_class_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        title: { type: Sequelize.STRING(160), allowNull: false },
        content: { type: Sequelize.TEXT, allowNull: false },
        status: {
          type: Sequelize.ENUM(
            "submitted",
            "reviewed",
            "confirmed",
            "rejected",
          ),
          allowNull: false,
          defaultValue: "submitted",
        },
        reviewed_by_user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
        },
        reviewed_at: { type: "DATETIME(3)", allowNull: true },
        created_at: {
          type: "DATETIME(3)",
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
        },
        updated_at: {
          type: "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)",
        },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    for (const [field, table, target, name] of [
      [
        "submitted_by_user_id",
        "users",
        "user_id",
        "staff_reports_submitted_by_user_id_foreign_key",
      ],
      [
        "related_class_id",
        "gym_classes",
        "class_id",
        "staff_reports_related_class_id_foreign_key",
      ],
      [
        "reviewed_by_user_id",
        "users",
        "user_id",
        "staff_reports_reviewed_by_user_id_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("staff_reports", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("staff_reports");
  },
};
