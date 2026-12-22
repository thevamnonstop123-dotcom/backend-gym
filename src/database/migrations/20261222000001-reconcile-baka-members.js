'use strict';

// Adapt Baka's profile-history columns to the existing members table.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('members', 'image', { type: Sequelize.TEXT('long'), allowNull: true });
    await queryInterface.addColumn('members', 'previous_names', { type: Sequelize.JSON, allowNull: true });
    await queryInterface.addColumn('members', 'previous_phones', { type: Sequelize.JSON, allowNull: true });
    await queryInterface.addColumn('members', 'updated_by', { type: Sequelize.STRING(50), allowNull: true });
  },
  async down() {
    throw new Error('Automatic rollback can destroy member data; use a reviewed data-preserving rollback plan.');
  },
};
