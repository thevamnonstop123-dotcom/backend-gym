"use strict";
module.exports = (s, D) =>
  s.define(
    "Subscription",
    {
      subscriptionId: {
        type: D.BIGINT.UNSIGNED,
        field: "subscription_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: false,
      },
      planId: { type: D.BIGINT.UNSIGNED, field: "plan_id", allowNull: false },
      promotionId: {
        type: D.BIGINT.UNSIGNED,
        field: "promotion_id",
        allowNull: true,
      },
      planNameSnapshot: {
        type: D.STRING(100),
        field: "plan_name_snapshot",
        allowNull: true,
      },
      durationMonthsSnapshot: {
        type: D.INTEGER.UNSIGNED,
        field: "duration_months_snapshot",
        allowNull: true,
      },
      basePriceSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "base_price_snapshot",
        allowNull: true,
      },
      registrationFeeSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "registration_fee_snapshot",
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
      finalAmountSnapshot: {
        type: D.DECIMAL(12, 2),
        field: "final_amount_snapshot",
        allowNull: true,
      },
      billingProvider: {
        type: D.ENUM("stripe", "manual"),
        field: "billing_provider",
        allowNull: false,
        defaultValue: "stripe",
      },
      stripeSubscriptionId: {
        type: D.STRING(100),
        field: "stripe_subscription_id",
        allowNull: true,
        unique: "subscriptions_stripe_subscription_id_unique",
      },
      bonusDays: {
        type: D.INTEGER.UNSIGNED,
        field: "bonus_days",
        allowNull: false,
        defaultValue: 0,
      },
      startDate: { type: D.DATE, field: "start_date", allowNull: true },
      endDate: { type: D.DATE, field: "end_date", allowNull: true },
      trialEndsAt: { type: D.DATE, field: "trial_ends_at", allowNull: true },
      canceledAt: { type: D.DATE, field: "canceled_at", allowNull: true },
      status: {
        type: D.ENUM(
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
      createdAt: {
        type: D.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: D.DATE,
        field: "updated_at",
        allowNull: true,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "subscriptions", timestamps: false },
  );
