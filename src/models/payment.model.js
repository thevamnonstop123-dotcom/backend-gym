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
        type: DataTypes.ENUM('membership', 'registration', 'daily', 'class'),
        allowNull: false,
        defaultValue: 'membership',
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      pending_registration_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      daily_pass_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      settled_from_payment_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      settled_from_receipt_no: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      item_name_snapshot: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      promo_code_snapshot: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      base_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      discount_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      paid_amount_snapshot: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      remaining_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK',
      },
      payment_method: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      mobile_provider: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      reference_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      payment_proof_url: {
        type: DataTypes.TEXT('long'),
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
      status: {
        type: DataTypes.ENUM('pending', 'partial', 'paid', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending',
      },
      paid_at: {
        type: DataTypes.DATE,
        allowNull: true,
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
    Payment.belongsTo(models.Member, {
      foreignKey: 'member_id',
      as: 'member',
    });
    Payment.belongsTo(models.Subscription, {
      foreignKey: 'subscription_id',
      as: 'subscription',
    });
    if (models.DailyPass) {
      Payment.belongsTo(models.DailyPass, {
        foreignKey: 'daily_pass_id',
        as: 'dailyPass',
      });
    }
    Payment.belongsTo(models.Payment, {
      foreignKey: 'settled_from_payment_id',
      as: 'settledFromPayment',
    });
  };

  return Payment;
};
