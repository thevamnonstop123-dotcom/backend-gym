'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.dropTable('pending_registrations');
  },

  async down() {
    // intentionally left blank
  },
};