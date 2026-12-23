'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('members', {
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      member_code: {
        type: Sequelize.STRING(30),
        allowNull: false,
        unique: true
      },
      full_name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      image: {
        type: Sequelize.TEXT('long'),
        allowNull: true
      },
      email: {
        type: Sequelize.STRING(150),
        allowNull: true,
        unique: true
      },
      phone: {
        type: Sequelize.STRING(30),
        allowNull: false
      },
      stripe_customer_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
        unique: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'blocked'),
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
      },
      previous_names: {
        type: Sequelize.JSON,
        allowNull: true
      },
      previous_phones: {
        type: Sequelize.JSON,
        allowNull: true
      },
      updated_by: {
        type: Sequelize.STRING(50),
        allowNull: true
      },
      credit_balance: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('members');
  }
};
