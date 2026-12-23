'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('daily_passes', {
      daily_pass_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      tier: {
        type: Sequelize.ENUM('express', 'standard', 'premium'),
        allowNull: false,
        unique: true
      },
      price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      facilities: {
        type: Sequelize.JSON,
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
    await queryInterface.dropTable('daily_passes');
  }
};
