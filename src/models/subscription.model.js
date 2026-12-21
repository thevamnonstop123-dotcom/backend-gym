"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Subscription",
    {
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      subscription_code: {
        type: DataTypes.STRING(30),
        allowNull: true,
        unique: true,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      plan_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      promotion_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      plan_name_snapshot: { type: DataTypes.STRING(100), allowNull: true },
      duration_months_snapshot: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      base_price_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      registration_fee_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      promo_code_snapshot: { type: DataTypes.STRING(50), allowNull: true },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      final_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      billing_provider: {
        type: DataTypes.ENUM("stripe", "manual"),
        allowNull: false,
        defaultValue: "stripe",
      },
      stripe_subscription_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: "subscriptions_stripe_subscription_id_unique",
      },
      stripe_customer_id: { type: DataTypes.STRING(100), allowNull: true },
      switched_to_subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      bonus_days: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      start_date: { type: DataTypes.DATE, allowNull: true },
      end_date: { type: DataTypes.DATE, allowNull: true },
      trial_ends_at: { type: DataTypes.DATE, allowNull: true },
      canceled_at: { type: DataTypes.DATE, allowNull: true },
      last_paid_date: { type: DataTypes.DATEONLY, allowNull: true },
      last_receipt_no: { type: DataTypes.STRING(50), allowNull: true },
      renewal_history: { type: DataTypes.JSON, allowNull: true },
      status: {
        type: DataTypes.ENUM("active", "inactive", "cancel", "switched"),
        allowNull: false,
        defaultValue: "active",
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "subscriptions", timestamps: false },
  );