'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('gym_classes', {
      class_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      trainer_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'trainers', key: 'trainer_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      created_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      starts_at: {
        type: Sequelize.DATE(3),
        allowNull: false
      },
      ends_at: {
        type: Sequelize.DATE(3),
        allowNull: false
      },
      capacity: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 20
      },
      booked_count: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      status: {
        type: Sequelize.ENUM('scheduled', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'scheduled'
      },
      location: {
        type: Sequelize.STRING(100),
        allowNull: true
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

    await queryInterface.addIndex('gym_classes', ['trainer_id'], {
      name: 'idx_gym_classes_trainer_id'
    });
    await queryInterface.addIndex('gym_classes', ['starts_at'], {
      name: 'idx_gym_classes_starts_at'
    });
    await queryInterface.addIndex('gym_classes', ['status'], {
      name: 'idx_gym_classes_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('gym_classes');
  }
};
