'use strict';

module.exports = function initializeRole(sequelize, DataTypes) {
  return sequelize.define(
    'Role',
    {
      roleId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'role_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      }
    },
    {
      tableName: 'roles',
      timestamps: false
    }
  );
};
