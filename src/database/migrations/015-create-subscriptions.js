'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('subscriptions', {
      subscription_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      plan_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'membership_plans', key: 'plan_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      promotion_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'promotions', key: 'promotion_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      plan_name_snapshot: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      duration_months_snapshot: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true
      },
      base_price_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true
      },
      registration_fee_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0.0
      },
      promo_code_snapshot: {
        type: Sequelize.STRING(50),
        allowNull: true
      },
      discount_amount_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0.0
      },
      final_amount_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true
      },
      billing_provider: {
        type: Sequelize.ENUM('stripe', 'manual'),
        allowNull: false,
        defaultValue: 'stripe'
      },
      stripe_subscription_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
        unique: true
      },
      stripe_customer_id: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      current_period_start: {
        type: Sequelize.DATE,
        allowNull: true
      },
      current_period_end: {
        type: Sequelize.DATE,
        allowNull: true
      },
      cancel_at_period_end: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      switched_to_subscription_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'subscriptions', key: 'subscription_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      subscription_code: {
        type: Sequelize.STRING(30),
        allowNull: true,
        unique: true
      },
      bonus_days: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      start_date: {
        type: Sequelize.DATE,
        allowNull: true
      },
      end_date: {
        type: Sequelize.DATE,
        allowNull: true
      },
      trial_ends_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      canceled_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      last_paid_date: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      last_receipt_no: {
        type: Sequelize.STRING(50),
        allowNull: true
      },
      renewal_history: {
        type: Sequelize.JSON,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'cancel', 'switched'),
        allowNull: false,
        defaultValue: 'active'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('subscriptions');
  }
};
