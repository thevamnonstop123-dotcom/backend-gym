'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('staff_work_attendance', {
      staff_work_attendance_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      staff_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'staff', key: 'staff_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      date: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      scheduled_in: {
        type: Sequelize.TIME,
        allowNull: false
      },
      scheduled_out: {
        type: Sequelize.TIME,
        allowNull: false
      },
      actual_in: {
        type: Sequelize.DATE(3),
        allowNull: true
      },
      actual_out: {
        type: Sequelize.DATE(3),
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('present', 'late', 'absent'),
        allowNull: false,
        defaultValue: 'present'
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      recorded_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('staff_work_attendance', ['staff_id', 'date'], {
      name: 'idx_staff_work_att_staff_date'
    });
    await queryInterface.addIndex('staff_work_attendance', ['status'], {
      name: 'idx_staff_work_att_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('staff_work_attendance');
  }
};
