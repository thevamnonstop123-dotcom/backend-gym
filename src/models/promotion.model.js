'use strict';

module.exports = (sequelize, DataTypes) => {
  const Promotion = sequelize.define(
    'Promotion',
    {
      promotion_id: {
        type: DataTypes.INTEGER.UNSIGNED,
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
        defaultValue: 'membership', // 'membership' | 'daily_pass' | 'both'
        validate: {
          isIn: [['membership', 'daily_pass', 'both']],
        },
      },
      title: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      description: {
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
        type: DataTypes.INTEGER,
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
        type: DataTypes.INTEGER,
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

  Promotion.associate = (models) => {
    Promotion.hasMany(models.Subscription, {
      foreignKey: 'promotion_id',
      as: 'subscriptions',
    });
  };

  return Promotion;
};