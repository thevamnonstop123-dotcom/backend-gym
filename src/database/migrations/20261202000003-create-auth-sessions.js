'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'auth_sessions',
      {
        session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false
        },
        token_hash: {
          type: 'CHAR(64) CHARACTER SET ascii COLLATE ascii_bin',
          allowNull: false
        },
        token_family: {
          type: 'CHAR(36) CHARACTER SET ascii COLLATE ascii_bin',
          allowNull: false
        },
        expires_at: {
          type: 'DATETIME(3)',
          allowNull: false
        },
        revoked_at: {
          type: 'DATETIME(3)',
          allowNull: true
        },
        replaced_by_session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true
        },
        created_at: {
          type: 'DATETIME(3)',
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
        }
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_general_ci'
      }
    );

    await queryInterface.addConstraint('auth_sessions', {
      fields: ['token_hash'],
      type: 'unique',
      name: 'auth_sessions_token_hash_unique'
    });

    await queryInterface.addIndex(
      'auth_sessions',
      ['user_id', 'token_family', 'revoked_at', 'expires_at'],
      {
        name: 'auth_sessions_user_family_revoked_expires_index'
      }
    );

    await queryInterface.addIndex('auth_sessions', ['expires_at'], {
      name: 'auth_sessions_expires_at_index'
    });

    await queryInterface.addIndex('auth_sessions', ['replaced_by_session_id'], {
      name: 'auth_sessions_replaced_by_session_id_index'
    });

    await queryInterface.addConstraint('auth_sessions', {
      fields: ['user_id'],
      type: 'foreign key',
      name: 'auth_sessions_user_id_foreign_key',
      references: {
        table: 'users',
        field: 'user_id'
      },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });

    await queryInterface.addConstraint('auth_sessions', {
      fields: ['replaced_by_session_id'],
      type: 'foreign key',
      name: 'auth_sessions_replaced_by_session_id_foreign_key',
      references: {
        table: 'auth_sessions',
        field: 'session_id'
      },
      onDelete: 'SET NULL',
      onUpdate: 'RESTRICT'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('auth_sessions');
  }
};
