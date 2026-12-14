"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "daily_passes",
      {
        daily_pass_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        tier: {
          type: Sequelize.ENUM("express", "standard", "premium"),
          allowNull: false,
        },
        price: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        currency: { type: Sequelize.STRING(10), allowNull: false },
        facilities: { type: Sequelize.JSON, allowNull: true },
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

    await queryInterface.addConstraint("daily_passes", {
      fields: ["tier"],
      type: "unique",
      name: "daily_passes_tier_unique",
    });
    for (const [name, fields, where] of [
      ["daily_passes_price_non_negative_check", ["price"], "`price` >= 0"],
      [
        "daily_passes_announced_boolean_check",
        ["announced"],
        "`announced` IN (0, 1)",
      ],
      [
        "daily_passes_effective_date_range_check",
        ["effective_from", "effective_to"],
        "`effective_from` IS NULL OR `effective_to` IS NULL OR `effective_to` >= `effective_from`",
      ],
    ]) {
      await queryInterface.addConstraint("daily_passes", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("daily_passes");
  },
};
