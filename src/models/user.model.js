'use strict';

module.exports = function initializeUser(sequelize, DataTypes) {
  return sequelize.define(
    'User',
    {
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'user_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      role_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'role_id',
        allowNull: false,
        references: {
          model: 'roles',
          key: 'role_id'
        },
        onDelete: 'RESTRICT',
        onUpdate: 'RESTRICT'
      },
      email: {
        type: DataTypes.STRING(254),
        allowNull: false,
        unique: 'users_email_unique'
      },
      password_hash: {
        type: DataTypes.STRING(255),
        field: 'password_hash',
        allowNull: false
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'Active',
        validate: {
          isIn: [['Active', 'Inactive']]
        }
      },
      auth_version: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'auth_version',
        allowNull: false,
        defaultValue: 0
      },
      created_at: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updated_at: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      }
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: {
        attributes: {
          exclude: ['password_hash']
        }
      },
      scopes: {
        withPasswordHash: {
          attributes: {}
        }
      }
    }
  );
};