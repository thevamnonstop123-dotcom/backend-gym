'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pending_registrations', {
      pending_registration_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      member_code: {
        type: Sequelize.STRING(30),
        allowNull: true,
      },
      full_name: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      image: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      email: {
        type: Sequelize.STRING(150),
        allowNull: true,
      },
      phone: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      plan_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: {
          model: 'membership_plans',
          key: 'plan_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      promotion_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: {
          model: 'promotions',
          key: 'promotion_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      billing_provider: {
        type: Sequelize.ENUM('stripe', 'manual'),
        allowNull: false,
        defaultValue: 'stripe',
      },
      stripe_customer_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      stripe_checkout_session_id: {
        type: Sequelize.STRING(150),
        allowNull: true,
        unique: true,
      },
      registration_fee: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      plan_price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      discount_amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      total_amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      currency: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'MMK',
      },
      status: {
        type: Sequelize.ENUM('pending', 'completed', 'expired', 'failed', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      expires_at: {
        type: Sequelize.DATE(3),
        allowNull: true,
      },
      completed_member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: {
          model: 'members',
          key: 'member_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      completed_subscription_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: {
          model: 'subscriptions',
          key: 'subscription_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      recorded_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      created_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
      },
      updated_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)'),
      },
    });

    await queryInterface.addIndex('pending_registrations', ['status']);
    await queryInterface.addIndex('pending_registrations', ['phone']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('pending_registrations');
  },
};