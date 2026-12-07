'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('equipment', {
      equipment_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      quantity: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      condition_status: {
        type: Sequelize.ENUM('Good', 'NeedsRepair', 'OutOfService'),
        allowNull: false,
        defaultValue: 'Good'
      },
      last_maintenance_on: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      next_maintenance_on: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('equipment', ['condition_status'], {
      name: 'idx_equipment_condition_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('equipment');
  }
};