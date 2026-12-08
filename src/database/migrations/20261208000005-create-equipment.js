"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "equipment",
      {
        equipment_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        name: { type: Sequelize.STRING(120), allowNull: false },
        quantity: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        condition_status: {
          type: Sequelize.ENUM("Good", "NeedsRepair", "OutOfService"),
          allowNull: false,
        },
        last_maintenance_on: { type: "DATE", allowNull: true },
        next_maintenance_on: { type: "DATE", allowNull: true },
        notes: { type: Sequelize.TEXT, allowNull: true },
        created_at: { type: "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP" },
        updated_at: {
          type: "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
        },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );

    for (const [name, fields, where] of [
      [
        "equipment_quantity_non_negative_check",
        ["quantity"],
        "`quantity` >= 0",
      ],
      [
        "equipment_maintenance_date_order_check",
        ["last_maintenance_on", "next_maintenance_on"],
        "`last_maintenance_on` IS NULL OR `next_maintenance_on` IS NULL OR `next_maintenance_on` >= `last_maintenance_on`",
      ],
    ]) {
      await queryInterface.addConstraint("equipment", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("equipment");
  },
};
