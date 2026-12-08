'use strict';

module.exports = function initializeSubscription(sequelize, DataTypes) {
  return sequelize.define(
    'Subscription',
    {
      subscriptionId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'subscription_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: false
      },
      planId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'plan_id',
        allowNull: false
      },
      promotionId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'promotion_id',
        allowNull: true
      },
      billingProvider: {
        type: DataTypes.ENUM('stripe', 'manual'),
        field: 'billing_provider',
        allowNull: false,
        defaultValue: 'stripe'
      },
      stripeSubscriptionId: {
        type: DataTypes.STRING(100),
        field: 'stripe_subscription_id',
        allowNull: true,
        unique: true
      },
      bonusDays: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'bonus_days',
        allowNull: false,
        defaultValue: 0
      },
      startDate: {
        type: DataTypes.DATE,
        field: 'start_date',
        allowNull: true
      },
      endDate: {
        type: DataTypes.DATE,
        field: 'end_date',
        allowNull: true
      },
      trialEndsAt: {
        type: DataTypes.DATE,
        field: 'trial_ends_at',
        allowNull: true
      },
      canceledAt: {
        type: DataTypes.DATE,
        field: 'canceled_at',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('pending', 'trialing', 'active', 'past_due', 'canceled', 'expired', 'unpaid'),
        allowNull: false,
        defaultValue: 'pending'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: 'updated_at',
        allowNull: true
      }
    },
    {
      tableName: 'subscriptions',
      timestamps: false
    }
  );
};