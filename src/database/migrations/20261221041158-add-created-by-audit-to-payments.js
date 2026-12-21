'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('payments');

    if (!table.created_by_user_id) {
      await queryInterface.addColumn('payments', 'created_by_user_id', {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        defaultValue: null,
        after: 'status',
      });
    }

    if (!table.created_by_name) {
      await queryInterface.addColumn('payments', 'created_by_name', {
        type: Sequelize.STRING(150),
        allowNull: true,
        defaultValue: null,
        after: 'created_by_user_id',
      });
    }

    if (!table.created_by_role) {
      await queryInterface.addColumn('payments', 'created_by_role', {
        type: Sequelize.STRING(40),
        allowNull: true,
        defaultValue: null,
        after: 'created_by_name',
      });
    }

    // Add index only if not already present (safe for MySQL / MariaDB)
    const indexes = await queryInterface.showIndex('payments');
    const hasIndex = indexes.some(
      (idx) => idx.name === 'idx_payments_created_by_user_id'
    );

    if (!hasIndex) {
      await queryInterface.addIndex('payments', ['created_by_user_id'], {
        name: 'idx_payments_created_by_user_id',
      });
    }
  },

  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('payments');
    if (indexes.some((idx) => idx.name === 'idx_payments_created_by_user_id')) {
      await queryInterface.removeIndex(
        'payments',
        'idx_payments_created_by_user_id'
      );
    }

    const table = await queryInterface.describeTable('payments');
    if (table.created_by_role) {
      await queryInterface.removeColumn('payments', 'created_by_role');
    }
    if (table.created_by_name) {
      await queryInterface.removeColumn('payments', 'created_by_name');
    }
    if (table.created_by_user_id) {
      await queryInterface.removeColumn('payments', 'created_by_user_id');
    }
  },
};