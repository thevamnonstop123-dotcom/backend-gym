'use strict';

module.exports = function initializeAuthSession(sequelize, DataTypes) {
  return sequelize.define(
    'AuthSession',
    {
      session_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'session_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'user_id',
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onDelete: 'RESTRICT',
        onUpdate: 'RESTRICT'
      },
      token_hash: {
        type: DataTypes.CHAR(64),
        field: 'token_hash',
        allowNull: false,
        unique: 'auth_sessions_token_hash_unique'
      },
      token_family: {
        type: DataTypes.CHAR(36),
        field: 'token_family',
        allowNull: false
      },
      expires_at: {
        type: DataTypes.DATE(3),
        field: 'expires_at',
        allowNull: false
      },
      revoked_at: {
        type: DataTypes.DATE(3),
        field: 'revoked_at',
        allowNull: true
      },
      replaced_by_session_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'replaced_by_session_id',
        allowNull: true,
        references: {
          model: 'auth_sessions',
          key: 'session_id'
        },
        onDelete: 'SET NULL',
        onUpdate: 'RESTRICT'
      },
      created_at: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      }
    },
    {
      tableName: 'auth_sessions',
      timestamps: false,
      defaultScope: {
        attributes: {
          exclude: ['token_hash']
        }
      },
      scopes: {
        withTokenHash: {
          attributes: {}
        }
      }
    }
  );
};