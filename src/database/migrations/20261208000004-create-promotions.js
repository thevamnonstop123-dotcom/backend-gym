"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "promotions",
      {
        promotion_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        code: { type: Sequelize.STRING(50), allowNull: false },
        title: { type: Sequelize.STRING(120), allowNull: false },
        start_date: { type: "DATE", allowNull: true },
        end_date: { type: "DATE", allowNull: true },
        max_uses: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        used_count: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        plan_benefits: { type: Sequelize.JSON, allowNull: true },
        status: {
          type: Sequelize.ENUM("active", "inactive", "expired"),
          allowNull: false,
          defaultValue: "inactive",
        },
        created_at: { type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );

    await queryInterface.addConstraint("promotions", {
      fields: ["code"],
      type: "unique",
      name: "promotions_code_unique",
    });
    for (const [name, fields, where] of [
      [
        "promotions_date_range_check",
        ["start_date", "end_date"],
        "`start_date` IS NULL OR `end_date` IS NULL OR `end_date` >= `start_date`",
      ],
      [
        "promotions_used_count_limit_check",
        ["max_uses", "used_count"],
        "`max_uses` IS NULL OR `used_count` <= `max_uses`",
      ],
    ]) {
      await queryInterface.addConstraint("promotions", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("promotions");
  },
};
