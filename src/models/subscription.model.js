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
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      switched_to_subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      billing_provider: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'manual',
      },
      stripe_subscription_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
        unique: true,
      },
      stripe_customer_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      plan_name_snapshot: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      duration_months_snapshot: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      final_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      start_date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      end_date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      last_paid_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      last_receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      canceled_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      renewal_history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'cancel'),
        allowNull: false,
        defaultValue: 'active',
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
    Subscription.belongsTo(models.Member, {
      foreignKey: 'member_id',
      as: 'member',
    });
    Subscription.belongsTo(models.MembershipPlan, {
      foreignKey: 'plan_id',
      as: 'plan',
    });
    if (models.Promotion) {
      Subscription.belongsTo(models.Promotion, {
        foreignKey: 'promotion_id',
        as: 'promotion',
      });
    }
    Subscription.belongsTo(models.Subscription, {
      foreignKey: 'switched_to_subscription_id',
      as: 'switchedToSubscription',
    });
    Subscription.hasMany(models.Payment, {
      foreignKey: 'subscription_id',
      as: 'payments',
    });
  };

  return Subscription;
};