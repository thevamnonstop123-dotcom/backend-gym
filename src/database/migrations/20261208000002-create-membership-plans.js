"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "membership_plans",
      {
        plan_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        name: { type: Sequelize.STRING(100), allowNull: false },
        tier: { type: Sequelize.STRING(50), allowNull: true },
        duration_months: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        price: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        registration_fee: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: false,
          defaultValue: "0.00",
        },
        facilities: { type: Sequelize.JSON, allowNull: true },
        currency: { type: Sequelize.STRING(10), allowNull: false },
        stripe_price_id: { type: Sequelize.STRING(100), allowNull: true },
        announced: {
          type: Sequelize.TINYINT(1),
          allowNull: false,
          defaultValue: 0,
        },
        status: {
          type: Sequelize.ENUM("active", "inactive"),
          allowNull: false,
          defaultValue: "inactive",
        },
        created_at: { type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
        announced_at: { type: Sequelize.DATE, allowNull: true },
        effective_from: { type: Sequelize.DATEONLY, allowNull: true },
        effective_to: { type: Sequelize.DATEONLY, allowNull: true },
        history: { type: Sequelize.JSON, allowNull: true },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );

    const checks = [
      [
        "membership_plans_duration_months_positive_check",
        ["duration_months"],
        "`duration_months` > 0",
      ],
      ["membership_plans_price_non_negative_check", ["price"], "`price` >= 0"],
      [
        "membership_plans_registration_fee_non_negative_check",
        ["registration_fee"],
        "`registration_fee` >= 0",
      ],
      [
        "membership_plans_announced_boolean_check",
        ["announced"],
        "`announced` IN (0, 1)",
      ],
      [
        "membership_plans_effective_date_range_check",
        ["effective_from", "effective_to"],
        "`effective_from` IS NULL OR `effective_to` IS NULL OR `effective_to` >= `effective_from`",
      ],
    ];
    for (const [name, fields, where] of checks) {
      await queryInterface.addConstraint("membership_plans", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("membership_plans");
  },
};
