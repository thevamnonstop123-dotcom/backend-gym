'use strict';

module.exports = (sequelize, DataTypes) => {
  const MembershipPlan = sequelize.define(
    'MembershipPlan',
    {
      plan_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      tier: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      duration_months: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      registration_fee: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        // Match the existing DECIMAL(12,2) database default exactly.
        defaultValue: '0.00',
      },
      facilities: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
      },
      stripe_price_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      effective_from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      effective_to: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'inactive',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'membership_plans',
      timestamps: false,
    }
  );

  return MembershipPlan;
};
