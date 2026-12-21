"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "membership_settings",
      {
        id: {
          type: Sequelize.TINYINT.UNSIGNED,
          allowNull: false,
          primaryKey: true,
        },
        registration_fee: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: false,
          defaultValue: "30000.00",
        },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );

    await queryInterface.addConstraint("membership_settings", {
      fields: ["registration_fee"],
      type: "check",
      name: "membership_settings_registration_fee_non_negative_check",
      where: Sequelize.literal("`registration_fee` >= 0"),
    });

    await queryInterface.addConstraint("membership_settings", {
      fields: ["id"],
      type: "check",
      name: "membership_settings_singleton_check",
      where: Sequelize.literal("`id` = 1"),
    });

    await queryInterface.bulkInsert("membership_settings", [
      { id: 1, registration_fee: "30000.00" },
    ]);
  },

  async down() {
    throw new Error("Automatic rollback would delete membership settings; use a reviewed data-preserving rollback plan.");
  },
};
