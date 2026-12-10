"use strict";
module.exports = (s, D) =>
  s.define(
    "Payment",
    {
      paymentId: {
        type: D.BIGINT.UNSIGNED,
        field: "payment_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      receiptNo: {
        type: D.STRING(50),
        field: "receipt_no",
        allowNull: false,
        unique: "payments_receipt_no_unique",
      },
      paymentType: {
        type: D.ENUM("membership", "registration", "daily"),
        field: "payment_type",
        allowNull: false,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: true,
      },
      guestId: { type: D.BIGINT.UNSIGNED, field: "guest_id", allowNull: true },
      subscriptionId: {
        type: D.BIGINT.UNSIGNED,
        field: "subscription_id",
        allowNull: true,
      },
      dailyPassId: {
        type: D.BIGINT.UNSIGNED,
        field: "daily_pass_id",
        allowNull: true,
      },
      itemNameSnapshot: {
        type: D.STRING(120),
        field: "item_name_snapshot",
        allowNull: true,
      },
      baseAmountSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "base_amount_snapshot",
        allowNull: true,
      },
      promoCodeSnapshot: {
        type: D.STRING(50),
        field: "promo_code_snapshot",
        allowNull: true,
      },
      discountAmountSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "discount_amount_snapshot",
        allowNull: true,
      },
      paidAmountSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "paid_amount_snapshot",
        allowNull: true,
      },
      paymentMethod: {
        type: D.STRING(40),
        field: "payment_method",
        allowNull: false,
      },
      amount: { type: D.DECIMAL(12, 2), allowNull: false },
      currency: { type: D.STRING(10), allowNull: false },
      referenceId: {
        type: D.STRING(120),
        field: "reference_id",
        allowNull: true,
      },
      receiptPrinted: {
        type: D.TINYINT(1),
        field: "receipt_printed",
        allowNull: false,
        defaultValue: 0,
      },
      printCount: {
        type: D.INTEGER.UNSIGNED,
        field: "print_count",
        allowNull: false,
        defaultValue: 0,
      },
      paidAt: { type: D.DATE, field: "paid_at", allowNull: true },
      status: {
        type: D.ENUM("pending", "paid", "failed", "refunded"),
        allowNull: false,
        defaultValue: "pending",
      },
      createdAt: {
        type: D.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "payments", timestamps: false },
  );
