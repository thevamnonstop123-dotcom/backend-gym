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
        type: Sequelize.ENUM('membership', 'registration', 'daily', 'class'),
        allowNull: false,
        defaultValue: 'membership'
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      guest_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'guests', key: 'guest_id' },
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
      item_name_snapshot: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      base_amount_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true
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
      paid_amount_snapshot: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true
      },
      payment_method: {
        type: Sequelize.STRING(40),
        allowNull: false
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      reference_id: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      stripe_invoice_id: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      stripe_payment_intent_id: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      receipt_printed: {
        type: Sequelize.TINYINT(1),
        allowNull: false,
        defaultValue: 0
      },
      paid_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('pending', 'partial', 'paid', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending'
      },
      created_by_user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        defaultValue: null
      },
      created_by_name: {
        type: Sequelize.STRING(150),
        allowNull: true,
        defaultValue: null
      },
      created_by_role: {
        type: Sequelize.STRING(40),
        allowNull: true,
        defaultValue: null
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      remaining_amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0
      },
      payment_proof_url: {
        type: Sequelize.TEXT('long'),
        allowNull: true
      },
      settled_from_payment_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'payments', key: 'payment_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      settled_from_receipt_no: {
        type: Sequelize.STRING(50),
        allowNull: true
      },
      mobile_provider: {
        type: Sequelize.STRING(30),
        allowNull: true
      },
      pending_registration_data: {
        type: Sequelize.JSON,
        allowNull: true
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('payments', ['created_by_user_id'], {
      name: 'idx_payments_created_by_user_id'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payments');
  }
};
