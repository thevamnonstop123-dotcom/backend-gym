'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('payments', {
      payment_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      receipt_no: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      payment_type: {
        type: Sequelize.ENUM('membership', 'registration', 'daily'),
        allowNull: false
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      subscription_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'subscriptions', key: 'subscription_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      daily_pass_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'daily_passes', key: 'daily_pass_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      payment_method: {
        type: Sequelize.STRING(40),
        allowNull: false
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      currency: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'MMK'
      },
      reference_id: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      receipt_printed: {
        type: Sequelize.TINYINT(1),
        allowNull: false,
        defaultValue: 0
      },
      print_count: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      paid_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('pending', 'paid', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('payments', ['member_id'], { name: 'idx_payments_member_id' });
    await queryInterface.addIndex('payments', ['subscription_id'], { name: 'idx_payments_subscription_id' });
    await queryInterface.addIndex('payments', ['daily_pass_id'], { name: 'idx_payments_daily_pass_id' });
    await queryInterface.addIndex('payments', ['status'], { name: 'idx_payments_status' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payments');
  }
};