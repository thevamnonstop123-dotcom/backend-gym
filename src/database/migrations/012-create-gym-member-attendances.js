'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('gym_member_attendances', {
      attendance_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      checked_in_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      checked_out_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      check_in_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      check_out_at: {
        type: Sequelize.DATE(3),
        allowNull: true
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('gym_member_attendances', ['member_id'], {
      name: 'idx_gym_member_att_member_id'
    });
    await queryInterface.addIndex('gym_member_attendances', ['check_in_at'], {
      name: 'idx_gym_member_att_check_in_at'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('gym_member_attendances');
  }
};
