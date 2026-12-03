'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE staff
       ADD CONSTRAINT staff_phone_unique UNIQUE (phone),
       ADD CONSTRAINT staff_contact_email_unique UNIQUE (contact_email)`
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE staff
       DROP INDEX staff_phone_unique,
       DROP INDEX staff_contact_email_unique`
    );
  }
};
