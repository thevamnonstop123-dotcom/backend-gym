'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('promotions');

    if (!columns.stripe_coupon_id) {
      await queryInterface.addColumn('promotions', 'stripe_coupon_id', {
        type: Sequelize.STRING(100),
        allowNull: true,
      });
    }

    if (!columns.stripe_promo_code_id) {
      await queryInterface.addColumn('promotions', 'stripe_promo_code_id', {
        type: Sequelize.STRING(100),
        allowNull: true,
      });
    }
  },

  async down() {
    throw new Error(
      'Automatic rollback is unsafe for this additive reconciliation.'
    );
  },
};