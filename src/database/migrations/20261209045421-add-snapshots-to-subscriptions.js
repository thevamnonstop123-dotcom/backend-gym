'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('subscriptions', 'plan_name_snapshot', {
      type: Sequelize.STRING(100),
      allowNull: true,
      after: 'promotion_id',
    });

    await queryInterface.addColumn('subscriptions', 'duration_months_snapshot', {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: true,
      after: 'plan_name_snapshot',
    });

    await queryInterface.addColumn('subscriptions', 'base_price_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      after: 'duration_months_snapshot',
    });

    await queryInterface.addColumn('subscriptions', 'registration_fee_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: 0.0,
      after: 'base_price_snapshot',
    });

    await queryInterface.addColumn('subscriptions', 'promo_code_snapshot', {
      type: Sequelize.STRING(50),
      allowNull: true,
      after: 'registration_fee_snapshot',
    });

    await queryInterface.addColumn('subscriptions', 'discount_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: 0.0,
      after: 'promo_code_snapshot',
    });

    await queryInterface.addColumn('subscriptions', 'final_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      after: 'discount_amount_snapshot',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('subscriptions', 'final_amount_snapshot');
    await queryInterface.removeColumn('subscriptions', 'discount_amount_snapshot');
    await queryInterface.removeColumn('subscriptions', 'promo_code_snapshot');
    await queryInterface.removeColumn('subscriptions', 'registration_fee_snapshot');
    await queryInterface.removeColumn('subscriptions', 'base_price_snapshot');
    await queryInterface.removeColumn('subscriptions', 'duration_months_snapshot');
    await queryInterface.removeColumn('subscriptions', 'plan_name_snapshot');
  },
};