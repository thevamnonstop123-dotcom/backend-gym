'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'users',
      {
        user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        role_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false
        },
        email: {
          type: Sequelize.STRING(254),
          allowNull: false
        },
        password_hash: {
          type: Sequelize.STRING(255),
          allowNull: false
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'Active'
        },
        auth_version: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0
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
        collate: 'utf8mb4_general_ci'
      }
    );

    await queryInterface.addConstraint('users', {
      fields: ['email'],
      type: 'unique',
      name: 'users_email_unique'
    });

    await queryInterface.addIndex('users', ['role_id'], {
      name: 'users_role_id_index'
    });

    await queryInterface.addConstraint('users', {
      fields: ['role_id'],
      type: 'foreign key',
      name: 'users_role_id_foreign_key',
      references: {
        table: 'roles',
        field: 'role_id'
      },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });

    await queryInterface.addConstraint('users', {
      fields: ['status'],
      type: 'check',
      name: 'users_status_check',
      // CAST makes these two status values case- and accent-sensitive.
      where: Sequelize.literal(
        "CAST(`status` AS BINARY) IN ('Active', 'Inactive')"
      )
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('users');
  }
};
