
'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex(
      'class_attendance',
      ['attendance_date', 'class_id', 'guest_phone'],
      {
        unique: true,
        name: 'uq_class_attendance_date_class_guest_phone'
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      'class_attendance',
      'uq_class_attendance_date_class_guest_phone'
    );
  }
};
