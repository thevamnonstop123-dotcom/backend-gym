'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'roles',
      {
        role_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        name: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true
        }
      },
      {
        engine: 'InnoDB'
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('roles');
  }
};
