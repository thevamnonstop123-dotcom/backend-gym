'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Member image base64/path support + audit/history fields
    await queryInterface.changeColumn('members', 'image', {
      type: Sequelize.TEXT('long'),
      allowNull: true,
    });

    await queryInterface.changeColumn('members', 'email', {
      type: Sequelize.STRING(150),
      allowNull: true,
      unique: true,
    });

    await queryInterface.addColumn('members', 'previous_names', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await queryInterface.addColumn('members', 'previous_phones', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await queryInterface.addColumn('members', 'updated_by', {
      type: Sequelize.STRING(50),
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('members', 'updated_by');
    await queryInterface.removeColumn('members', 'previous_phones');
    await queryInterface.removeColumn('members', 'previous_names');

    await queryInterface.changeColumn('members', 'email', {
      type: Sequelize.STRING(150),
      allowNull: true,
      unique: true,
    });

    await queryInterface.changeColumn('members', 'image', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },
};