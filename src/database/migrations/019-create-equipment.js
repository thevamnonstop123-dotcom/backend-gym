'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'equipment',
      {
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
          allowNull: false
        },
        condition_status: {
          type: Sequelize.ENUM('Good', 'NeedsRepair', 'OutOfService'),
          allowNull: false
        },
        last_maintenance_on: {
          type: 'DATE',
          allowNull: true
        },
        next_maintenance_on: {
          type: 'DATE',
          allowNull: true
        },
        notes: {
          type: Sequelize.TEXT,
          allowNull: true
        },
        created_at: {
          type: 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP'
        },
        updated_at: {
          type: 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
        }
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' }
    );

    await queryInterface.addConstraint('equipment', {
      fields: ['quantity'],
      type: 'check',
      name: 'equipment_quantity_non_negative_check',
      where: Sequelize.literal('`quantity` >= 0')
    });
    await queryInterface.addConstraint('equipment', {
      fields: ['last_maintenance_on', 'next_maintenance_on'],
      type: 'check',
      name: 'equipment_maintenance_date_order_check',
      where: Sequelize.literal(
        '`last_maintenance_on` IS NULL OR `next_maintenance_on` IS NULL OR `next_maintenance_on` >= `last_maintenance_on`'
      )
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('equipment');
  }
};
