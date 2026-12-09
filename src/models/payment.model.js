'use strict';

module.exports = (sequelize, DataTypes) => {
  const Payment = sequelize.define(
    'Payment',
    {
      payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      payment_type: {
        type: DataTypes.ENUM('membership', 'registration', 'daily'),
        allowNull: false,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      guest_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      daily_pass_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      item_name_snapshot: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      base_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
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
      paid_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      payment_method: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK',
      },
      reference_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      stripe_invoice_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      stripe_payment_intent_id: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      receipt_printed: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      print_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      paid_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('pending', 'paid', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'payments',
      timestamps: false,
    }
  );

  Payment.associate = (models) => {
    Payment.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    Payment.belongsTo(models.Guest, { foreignKey: 'guest_id', as: 'guest' });
    Payment.belongsTo(models.Subscription, { foreignKey: 'subscription_id', as: 'subscription' });
    Payment.belongsTo(models.DailyPass, { foreignKey: 'daily_pass_id', as: 'dailyPass' });
  };

  return Payment;
};