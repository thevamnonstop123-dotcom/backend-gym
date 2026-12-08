"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "gym_classes",
      {
        class_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        trainer_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        created_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        name: { type: Sequelize.STRING(120), allowNull: false },
        starts_at: { type: "DATETIME(3)", allowNull: false },
        ends_at: { type: "DATETIME(3)", allowNull: false },
        capacity: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        status: {
          type: Sequelize.ENUM("scheduled", "active", "completed", "cancelled"),
          allowNull: false,
          defaultValue: "scheduled",
        },
        location: { type: Sequelize.STRING(100), allowNull: true },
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
        "trainer_id",
        "trainers",
        "trainer_id",
        "gym_classes_trainer_id_foreign_key",
      ],
      ["created_by", "users", "user_id", "gym_classes_created_by_foreign_key"],
    ])
      await queryInterface.addConstraint("gym_classes", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    for (const [name, fields, where] of [
      ["gym_classes_capacity_positive_check", ["capacity"], "`capacity` > 0"],
      [
        "gym_classes_time_order_check",
        ["starts_at", "ends_at"],
        "`ends_at` > `starts_at`",
      ],
    ])
      await queryInterface.addConstraint("gym_classes", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("gym_classes");
  },
};
