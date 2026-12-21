'use strict';

module.exports = function initializeAuthSession(sequelize, DataTypes) {
  return sequelize.define(
    'AuthSession',
    {
      sessionId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'session_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      userId: {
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
      tokenHash: {
        type: DataTypes.CHAR(64),
        field: 'token_hash',
        allowNull: false,
        unique: 'auth_sessions_token_hash_unique'
      },
      tokenFamily: {
        type: DataTypes.CHAR(36),
        field: 'token_family',
        allowNull: false
      },
      expiresAt: {
        type: DataTypes.DATE(3),
        field: 'expires_at',
        allowNull: false
      },
      revokedAt: {
        type: DataTypes.DATE(3),
        field: 'revoked_at',
        allowNull: true
      },
      replacedBySessionId: {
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
      createdAt: {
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
          exclude: ['tokenHash']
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
