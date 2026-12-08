"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "trainers",
      {
        trainer_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        staff_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        specialty: { type: Sequelize.STRING(255), allowNull: true },
        session_rate: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        bio: { type: Sequelize.TEXT, allowNull: true },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: "Active",
        },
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

    await queryInterface.addConstraint("trainers", {
      fields: ["staff_id"],
      type: "unique",
      name: "trainers_staff_id_unique",
    });
    await queryInterface.addConstraint("trainers", {
      fields: ["staff_id"],
      type: "foreign key",
      name: "trainers_staff_id_foreign_key",
      references: { table: "staff", field: "staff_id" },
      onDelete: "RESTRICT",
      onUpdate: "RESTRICT",
    });
    await queryInterface.addConstraint("trainers", {
      fields: ["session_rate"],
      type: "check",
      name: "trainers_session_rate_non_negative_check",
      where: Sequelize.literal("`session_rate` IS NULL OR `session_rate` >= 0"),
    });
    await queryInterface.addConstraint("trainers", {
      fields: ["status"],
      type: "check",
      name: "trainers_status_check",
      where: Sequelize.literal(
        "CAST(`status` AS BINARY) IN ('Active', 'Inactive')",
      ),
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("trainers");
  },
};
