"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Payment",
    {
      payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: "payments_receipt_no_unique",
      },
      payment_type: {
        type: DataTypes.ENUM("membership", "registration", "daily", "class"),
        allowNull: false,
        defaultValue: "membership",
      },
      member_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      guest_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      subscription_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      daily_pass_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      item_name_snapshot: { type: DataTypes.STRING(255), allowNull: true },
      base_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      promo_code_snapshot: { type: DataTypes.STRING(50), allowNull: true },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      paid_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      payment_method: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      reference_id: { type: DataTypes.STRING(120), allowNull: true },
      stripe_invoice_id: { type: DataTypes.STRING(120), allowNull: true },
      stripe_payment_intent_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      receipt_printed: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      paid_at: { type: DataTypes.DATE, allowNull: true },
      status: {
        type: DataTypes.ENUM("pending", "partial", "paid", "failed", "refunded"),
        allowNull: false,
        defaultValue: "pending",
      },
      created_by_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      created_by_name: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      created_by_role: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      verification_status: {
        type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'),
        allowNull: false,
        defaultValue: 'pending',
      },
      verified_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      verified_by_name: { type: DataTypes.STRING(150), allowNull: true },
      verified_at: { type: DataTypes.DATE, allowNull: true },
      rejected_by_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      rejected_at: { type: DataTypes.DATE, allowNull: true },
      verification_note: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: { type: DataTypes.DATE, allowNull: true },
      remaining_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      payment_proof_url: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      settled_from_payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      settled_from_receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      mobile_provider: { type: DataTypes.STRING(30), allowNull: true },
      pending_registration_data: { type: DataTypes.JSON, allowNull: true },
    },
    { tableName: "payments", timestamps: false },
  );
