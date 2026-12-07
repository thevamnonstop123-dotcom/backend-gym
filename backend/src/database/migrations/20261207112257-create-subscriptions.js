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
      status: {
        type: Sequelize.ENUM('pending', 'trialing', 'active', 'past_due', 'canceled', 'expired', 'unpaid'),
        allowNull: false,
        defaultValue: 'pending'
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
    });

    await queryInterface.addIndex('subscriptions', ['member_id'], { name: 'idx_subscriptions_member_id' });
    await queryInterface.addIndex('subscriptions', ['plan_id'], { name: 'idx_subscriptions_plan_id' });
    await queryInterface.addIndex('subscriptions', ['promotion_id'], { name: 'idx_subscriptions_promotion_id' });
    await queryInterface.addIndex('subscriptions', ['status'], { name: 'idx_subscriptions_status' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('subscriptions');
  }
};