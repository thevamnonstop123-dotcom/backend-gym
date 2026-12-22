'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`subscriptions\`
      MODIFY COLUMN \`status\` ENUM('active', 'inactive', 'cancel', 'switched')
      NOT NULL DEFAULT 'active'
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`subscriptions\`
      MODIFY COLUMN \`status\` ENUM('active', 'inactive', 'cancel')
      NOT NULL DEFAULT 'active'
    `);
  },
};