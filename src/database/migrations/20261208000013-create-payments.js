"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "payments",
      {
        payment_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        receipt_no: { type: Sequelize.STRING(50), allowNull: false },
        payment_type: {
          type: Sequelize.ENUM("membership", "registration", "daily"),
          allowNull: false,
        },
        member_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        guest_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        subscription_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        daily_pass_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        payment_method: { type: Sequelize.STRING(40), allowNull: false },
        amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        currency: { type: Sequelize.STRING(10), allowNull: false },
        reference_id: { type: Sequelize.STRING(120), allowNull: true },
        receipt_printed: {
          type: Sequelize.TINYINT(1),
          allowNull: false,
          defaultValue: 0,
        },
        print_count: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        paid_at: { type: "DATETIME", allowNull: true },
        status: {
          type: Sequelize.ENUM("pending", "paid", "failed", "refunded"),
          allowNull: false,
          defaultValue: "pending",
        },
        created_at: { type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
        item_name_snapshot: { type: Sequelize.STRING(120), allowNull: true },
        base_amount_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        promo_code_snapshot: { type: Sequelize.STRING(50), allowNull: true },
        discount_amount_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        paid_amount_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    await queryInterface.addConstraint("payments", {
      fields: ["receipt_no"],
      type: "unique",
      name: "payments_receipt_no_unique",
    });
    for (const [field, table, target, name] of [
      ["member_id", "members", "member_id", "payments_member_id_foreign_key"],
      ["guest_id", "guests", "guest_id", "payments_guest_id_foreign_key"],
      [
        "subscription_id",
        "subscriptions",
        "subscription_id",
        "payments_subscription_id_foreign_key",
      ],
      [
        "daily_pass_id",
        "daily_passes",
        "daily_pass_id",
        "payments_daily_pass_id_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("payments", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    for (const [name, fields, where] of [
      [
        "payments_receipt_printed_boolean_check",
        ["receipt_printed"],
        "`receipt_printed` IN (0, 1)",
      ],
      ["payments_amount_non_negative_check", ["amount"], "`amount` >= 0"],
    ])
      await queryInterface.addConstraint("payments", {
        fields,
        type: "check",
        name,
        where: Sequelize.literal(where),
      });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("payments");
  },
};
