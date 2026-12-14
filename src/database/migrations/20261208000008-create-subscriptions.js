"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "subscriptions",
      {
        subscription_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        member_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        plan_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        promotion_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        billing_provider: {
          type: Sequelize.ENUM("stripe", "manual"),
          allowNull: false,
          defaultValue: "stripe",
        },
        stripe_subscription_id: {
          type: Sequelize.STRING(100),
          allowNull: true,
        },
        bonus_days: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        start_date: { type: "DATETIME", allowNull: true },
        end_date: { type: "DATETIME", allowNull: true },
        trial_ends_at: { type: "DATETIME", allowNull: true },
        canceled_at: { type: "DATETIME", allowNull: true },
        status: {
          type: Sequelize.ENUM(
            "pending",
            "trialing",
            "active",
            "past_due",
            "canceled",
            "expired",
            "unpaid",
          ),
          allowNull: false,
          defaultValue: "pending",
        },
        created_at: { type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
        updated_at: {
          type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
        },
        plan_name_snapshot: { type: Sequelize.STRING(100), allowNull: true },
        duration_months_snapshot: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        base_price_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        registration_fee_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        promo_code_snapshot: { type: Sequelize.STRING(50), allowNull: true },
        discount_amount_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
        final_amount_snapshot: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    await queryInterface.addConstraint("subscriptions", {
      fields: ["stripe_subscription_id"],
      type: "unique",
      name: "subscriptions_stripe_subscription_id_unique",
    });
    for (const [field, table, target, name] of [
      [
        "member_id",
        "members",
        "member_id",
        "subscriptions_member_id_foreign_key",
      ],
      [
        "plan_id",
        "membership_plans",
        "plan_id",
        "subscriptions_plan_id_foreign_key",
      ],
      [
        "promotion_id",
        "promotions",
        "promotion_id",
        "subscriptions_promotion_id_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("subscriptions", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    await queryInterface.addConstraint("subscriptions", {
      fields: ["start_date", "end_date"],
      type: "check",
      name: "subscriptions_date_range_check",
      where: Sequelize.literal(
        "`start_date` IS NULL OR `end_date` IS NULL OR `end_date` >= `start_date`",
      ),
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("subscriptions");
  },
};
