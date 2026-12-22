'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('membership_plans', {
      plan_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      tier: {
        type: Sequelize.STRING(50),
        allowNull: true
      },
      duration_months: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false
      },
      price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      facilities: {
        type: Sequelize.JSON,
        allowNull: true
      },
      stripe_price_id: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      announced: {
        type: Sequelize.TINYINT(1),
        allowNull: false,
        defaultValue: 0
      },
      announced_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      history: {
        type: Sequelize.JSON,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('membership_plans');
  }
};
