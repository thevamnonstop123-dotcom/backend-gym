'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('trainers', {
      trainer_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      staff_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        unique: true,
        references: { model: 'staff', key: 'staff_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      specialty: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      session_rate: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0.0
      },
      bio: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'Active'
      },
      created_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updated_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)')
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('trainers', ['status'], {
      name: 'idx_trainers_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('trainers');
  }
};
