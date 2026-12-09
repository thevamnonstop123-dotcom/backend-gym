'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('payments', 'item_name_snapshot', {
      type: Sequelize.STRING(120),
      allowNull: true,
      after: 'daily_pass_id',
    });

    await queryInterface.addColumn('payments', 'base_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      after: 'item_name_snapshot',
    });

    await queryInterface.addColumn('payments', 'promo_code_snapshot', {
      type: Sequelize.STRING(50),
      allowNull: true,
      after: 'base_amount_snapshot',
    });

    await queryInterface.addColumn('payments', 'discount_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: 0.0,
      after: 'promo_code_snapshot',
    });

    await queryInterface.addColumn('payments', 'paid_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      after: 'discount_amount_snapshot',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('payments', 'paid_amount_snapshot');
    await queryInterface.removeColumn('payments', 'discount_amount_snapshot');
    await queryInterface.removeColumn('payments', 'promo_code_snapshot');
    await queryInterface.removeColumn('payments', 'base_amount_snapshot');
    await queryInterface.removeColumn('payments', 'item_name_snapshot');
  },
};