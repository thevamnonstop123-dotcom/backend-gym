'use strict';

// Retain Baka's existing identifier fields without recreating promotions.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('promotions', 'stripe_coupon_id', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('promotions', 'stripe_promo_code_id', { type: Sequelize.STRING(100), allowNull: true });
  },
  async down() { throw new Error('Use a reviewed data-preserving rollback plan for promotions.'); },
};
