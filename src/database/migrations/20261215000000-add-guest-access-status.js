"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("guests", "status", {
      type: Sequelize.ENUM("active", "inactive", "blocked"),
      allowNull: false,
      defaultValue: "active",
    });
    await queryInterface.addColumn("guests", "active_until", {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });

    await queryInterface.sequelize.query(`
      UPDATE guests
      SET active_until = DATE(last_visited_at),
          status = CASE
            WHEN last_visited_at IS NOT NULL AND DATE(last_visited_at) >= CURRENT_DATE
              THEN 'active'
            ELSE 'inactive'
          END
      WHERE guest_type IN ('daily_pass', 'both')
    `);
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("guests", "active_until");
    await queryInterface.removeColumn("guests", "status");
  },
};
