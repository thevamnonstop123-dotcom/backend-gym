'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('daily_passes');
    const constraints = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'daily_passes'
         AND CONSTRAINT_TYPE = 'CHECK'
         AND CONSTRAINT_NAME = 'daily_passes_effective_date_range_check'`,
      { type: Sequelize.QueryTypes.SELECT },
    );

    if (constraints.length > 0) {
      await queryInterface.removeConstraint(
        'daily_passes',
        'daily_passes_effective_date_range_check',
      );
    }
    if (table.effective_from) {
      await queryInterface.removeColumn('daily_passes', 'effective_from');
    }
    if (table.effective_to) {
      await queryInterface.removeColumn('daily_passes', 'effective_to');
    }
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('daily_passes');

    if (!table.effective_from) {
      await queryInterface.addColumn('daily_passes', 'effective_from', {
        type: Sequelize.DATEONLY,
        allowNull: true,
      });
    }
    if (!table.effective_to) {
      await queryInterface.addColumn('daily_passes', 'effective_to', {
        type: Sequelize.DATEONLY,
        allowNull: true,
      });
    }

    const constraints = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'daily_passes'
         AND CONSTRAINT_TYPE = 'CHECK'
         AND CONSTRAINT_NAME = 'daily_passes_effective_date_range_check'`,
      { type: Sequelize.QueryTypes.SELECT },
    );
    if (constraints.length === 0) {
      await queryInterface.addConstraint('daily_passes', {
        fields: ['effective_from', 'effective_to'],
        type: 'check',
        name: 'daily_passes_effective_date_range_check',
        where: Sequelize.literal(
          '`effective_from` IS NULL OR `effective_to` IS NULL OR `effective_to` >= `effective_from`',
        ),
      });
    }
  },
};
