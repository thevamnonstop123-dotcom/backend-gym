'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'staff',
      {
        staff_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true
        },
        full_name: {
          type: Sequelize.STRING(150),
          allowNull: false
        },
        phone: {
          type: Sequelize.STRING(30),
          allowNull: true
        },
        contact_email: {
          type: Sequelize.STRING(254),
          allowNull: true
        },
        position: {
          type: Sequelize.STRING(100),
          allowNull: true
        },
        hire_date: {
          type: 'DATE',
          allowNull: true
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'Active'
        },
        created_at: {
          type: 'DATETIME(3)',
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
        },
        updated_at: {
          // Sequelize 6 does not emit fractional precision or ON UPDATE for DATE.
          type: 'DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)'
        }
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_0900_ai_ci'
      }
    );

    await queryInterface.addConstraint('staff', {
      fields: ['user_id'],
      type: 'unique',
      name: 'staff_user_id_unique'
    });

    await queryInterface.addConstraint('staff', {
      fields: ['user_id'],
      type: 'foreign key',
      name: 'staff_user_id_foreign_key',
      references: {
        table: 'users',
        field: 'user_id'
      },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });

    await queryInterface.addConstraint('staff', {
      fields: ['status'],
      type: 'check',
      name: 'staff_status_check',
      // CAST makes these two status values case- and accent-sensitive.
      where: Sequelize.literal(
        "CAST(`status` AS BINARY) IN ('Active', 'Inactive')"
      )
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('staff');
  }
};
