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
        benefit_type: { type: Sequelize.STRING(30), allowNull: true },
        discount_percent: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
        discount_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        bonus_days: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        announced: { type: Sequelize.TINYINT(1), allowNull: false, defaultValue: 0 },
        description: { type: Sequelize.JSON, allowNull: true },
        announced_at: { type: Sequelize.DATE, allowNull: true },
        history: { type: Sequelize.JSON, allowNull: true },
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
      [
        "promotions_benefit_type_check",
        ["benefit_type"],
        "`benefit_type` IS NULL OR `benefit_type` IN ('discount_percent', 'discount_amount', 'bonus_days')",
      ],
      [
        "promotions_benefit_values_check",
        ["benefit_type", "discount_percent", "discount_amount", "bonus_days"],
        "((`benefit_type` IS NULL AND `discount_percent` IS NULL AND `discount_amount` IS NULL AND `bonus_days` IS NULL) OR (`benefit_type` = 'discount_percent' AND `discount_percent` IS NOT NULL AND `discount_percent` > 0 AND `discount_percent` <= 100 AND `discount_amount` IS NULL AND `bonus_days` IS NULL) OR (`benefit_type` = 'discount_amount' AND `discount_percent` IS NULL AND `discount_amount` IS NOT NULL AND `discount_amount` > 0 AND `bonus_days` IS NULL) OR (`benefit_type` = 'bonus_days' AND `discount_percent` IS NULL AND `discount_amount` IS NULL AND `bonus_days` IS NOT NULL AND `bonus_days` > 0)) IS TRUE",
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
