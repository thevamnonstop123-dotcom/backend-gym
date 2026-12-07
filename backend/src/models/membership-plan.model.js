'use strict';

module.exports = function initializeMembershipPlan(sequelize, DataTypes) {
  return sequelize.define(
    'MembershipPlan',
    {
      planId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'plan_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      tier: {
        type: DataTypes.STRING(50),
        allowNull: true
      },
      durationMonths: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'duration_months',
        allowNull: false
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
      },
      registrationFee: {
        type: DataTypes.DECIMAL(12, 2),
        field: 'registration_fee',
        allowNull: false,
        defaultValue: 0.0
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK'
      },
      stripePriceId: {
        type: DataTypes.STRING(100),
        field: 'stripe_price_id',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      }
    },
    {
      tableName: 'membership_plans',
      timestamps: false
    }
  );
};