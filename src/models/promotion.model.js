'use strict';

module.exports = (sequelize, DataTypes) => {
  const Promotion = sequelize.define(
    'Promotion',
    {
      promotion_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      applicable_to: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'membership',
      },
      title: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      description: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      plan_benefits: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      benefit_type: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: 'discount_percent',
      },
      discount_percent: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
      },
      discount_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      bonus_days: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      stripe_coupon_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      stripe_promo_code_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      max_uses: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      used_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'active',
      },
      announced: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: 'promotions',
      timestamps: false,
    }
  );

  return Promotion;
};