"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "members",
      {
        member_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        member_code: { type: Sequelize.STRING(30), allowNull: false },
        full_name: { type: Sequelize.STRING(120), allowNull: false },
        image: { type: Sequelize.STRING(255), allowNull: true },
        email: { type: Sequelize.STRING(150), allowNull: true },
        phone: { type: Sequelize.STRING(30), allowNull: false },
        stripe_customer_id: { type: Sequelize.STRING(100), allowNull: true },
        status: {
          type: Sequelize.ENUM("active", "inactive", "blocked"),
          allowNull: false,
          defaultValue: "active",
        },
        created_at: { type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
        updated_at: {
          type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
        },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );

    for (const [field, name] of [
      ["member_code", "members_member_code_unique"],
      ["email", "members_email_unique"],
      ["stripe_customer_id", "members_stripe_customer_id_unique"],
    ]) {
      await queryInterface.addConstraint("members", {
        fields: [field],
        type: "unique",
        name,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("members");
  },
};
