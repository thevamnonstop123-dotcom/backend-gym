'use strict';

module.exports = (sequelize, DataTypes) => {
  const MembershipPlan = sequelize.define(
    'MembershipPlan',
    {
      planId: {
        type: DataTypes.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
        field: 'plan_id'
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      tier: {
        type: DataTypes.STRING(50),
        allowNull: true
      },
      duration: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 1,
        field: 'duration_months'
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
      },
      registrationFee: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'registration_fee'
      },
      benefits: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        field: 'facilities'
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK'
      },
      stripePriceId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'stripe_price_id'
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      announced: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'created_at'
      }
    },
    {
      tableName: 'membership_plans',
      timestamps: false
    }
  );

  return MembershipPlan;
};