'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PendingRegistration extends Model {
    static associate(models) {
      PendingRegistration.belongsTo(models.MembershipPlan, {
        foreignKey: 'plan_id',
        as: 'plan',
      });
      PendingRegistration.belongsTo(models.Promotion, {
        foreignKey: 'promotion_id',
        as: 'promotion',
      });
      PendingRegistration.belongsTo(models.Member, {
        foreignKey: 'completed_member_id',
        as: 'completedMember',
      });
      PendingRegistration.belongsTo(models.Subscription, {
        foreignKey: 'completed_subscription_id',
        as: 'completedSubscription',
      });
      PendingRegistration.belongsTo(models.User, {
        foreignKey: 'recorded_by',
        as: 'recorder',
      });
    }
  }

  PendingRegistration.init(
    {
      pending_registration_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
      },
      member_code: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      full_name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      image: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      phone: {
        type: DataTypes.STRING(30),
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
      billing_provider: {
        type: DataTypes.ENUM('stripe', 'manual'),
        allowNull: false,
        defaultValue: 'stripe',
      },
      stripe_customer_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      stripe_checkout_session_id: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: true,
      },
      registration_fee: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      plan_price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      discount_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      total_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK',
      },
      status: {
        type: DataTypes.ENUM('pending', 'completed', 'expired', 'failed', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      expires_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      completed_member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      completed_subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      recorded_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'PendingRegistration',
      tableName: 'pending_registrations',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return PendingRegistration;
};