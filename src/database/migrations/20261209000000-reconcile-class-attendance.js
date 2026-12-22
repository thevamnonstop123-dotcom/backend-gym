'use strict';

// Preserve baseline guest IDs while accepting Project11's guest snapshots.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('class_attendance', 'guest_name', { type: Sequelize.STRING(120), allowNull: true });
    await queryInterface.addColumn('class_attendance', 'guest_phone', { type: Sequelize.STRING(30), allowNull: true });
    await queryInterface.removeConstraint('class_attendance', 'class_attendance_exactly_one_participant_check');
    await queryInterface.addConstraint('class_attendance', {
      fields: ['member_id', 'guest_id', 'guest_name', 'guest_phone'],
      type: 'check', name: 'class_attendance_exactly_one_participant_check',
      where: Sequelize.literal('(`member_id` IS NOT NULL AND `guest_id` IS NULL AND `guest_name` IS NULL AND `guest_phone` IS NULL) OR (`member_id` IS NULL AND ((`guest_id` IS NOT NULL AND `guest_name` IS NULL AND `guest_phone` IS NULL) OR (`guest_id` IS NULL AND `guest_name` IS NOT NULL AND `guest_phone` IS NOT NULL)))'),
    });
  },
  async down() { throw new Error('Use a reviewed data-preserving rollback plan for class attendance.'); },
};
