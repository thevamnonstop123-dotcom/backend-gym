'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('guests', {
      guest_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      full_name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      phone: {
        type: Sequelize.STRING(40),
        allowNull: true
      },
      guest_type: {
        type: Sequelize.ENUM('daily_pass', 'class', 'both'),
        allowNull: false
      },
      visit_count: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      last_visited_at: {
        type: Sequelize.DATE,
        allowNull: true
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
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'blocked'),
        allowNull: false,
        defaultValue: 'active'
      },
      active_until: {
        type: Sequelize.DATEONLY,
        allowNull: true
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('guests', ['full_name', 'phone'], {
      unique: true,
      name: 'guests_full_name_phone_unique'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('guests');
  }
};
