'use strict';

module.exports = (sequelize, DataTypes) => {
  const Subscription = sequelize.define(
    'Subscription',
    {
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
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
      plan_name_snapshot: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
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
        defaultValue: 0.0,
      },
      promo_code_snapshot: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0.0,
      },
      final_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      billing_provider: {
        type: DataTypes.ENUM('stripe', 'manual'),
        allowNull: false,
        defaultValue: 'stripe',
      },
      stripe_subscription_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: true,
      },
      stripe_customer_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      bonus_days: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      start_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      end_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      current_period_start: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      current_period_end: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      trial_ends_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      canceled_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      cancel_at_period_end: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      status: {
        type: DataTypes.ENUM('pending', 'trialing', 'active', 'past_due', 'canceled', 'expired', 'unpaid'),
        allowNull: false,
        defaultValue: 'pending',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'subscriptions',
      timestamps: false,
    }
  );

  Subscription.associate = (models) => {
    Subscription.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    Subscription.belongsTo(models.MembershipPlan, { foreignKey: 'plan_id', as: 'plan' });
    Subscription.belongsTo(models.Promotion, { foreignKey: 'promotion_id', as: 'promotion' });
    Subscription.hasMany(models.Payment, { foreignKey: 'subscription_id', as: 'payments' });
    Subscription.hasMany(models.Notification, { foreignKey: 'subscription_id', as: 'notifications' });
  };

  return Subscription;
};