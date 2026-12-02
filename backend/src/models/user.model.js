'use strict';

module.exports = function initializeUser(sequelize, DataTypes) {
  return sequelize.define(
    'User',
    {
      userId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'user_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      roleId: {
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
      passwordHash: {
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
      authVersion: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'auth_version',
        allowNull: false,
        defaultValue: 0
      },
      createdAt: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updatedAt: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      }
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
      defaultScope: {
        attributes: {
          exclude: ['passwordHash']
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
