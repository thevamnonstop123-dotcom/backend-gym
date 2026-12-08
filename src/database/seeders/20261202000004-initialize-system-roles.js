'use strict';

const systemRoles = ['Admin', 'Receptionist', 'Trainer', 'Accountant'];

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert(
      'roles',
      systemRoles.map((name) => ({ name })),
      { ignoreDuplicates: true }
    );
  },

  async down() {
    throw new Error(
      'Unsafe rollback refused: roles do not record which seeder created them.'
    );
  }
};
