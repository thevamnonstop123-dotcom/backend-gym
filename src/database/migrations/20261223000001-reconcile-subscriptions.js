'use strict';

// Add only Baka fields absent from the baseline and retain every existing status.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('subscriptions', 'stripe_customer_id', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('subscriptions', 'switched_to_subscription_id', {
      type: Sequelize.BIGINT.UNSIGNED, allowNull: true,
      references: { model: 'subscriptions', key: 'subscription_id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('subscriptions', 'last_paid_date', { type: Sequelize.DATEONLY, allowNull: true });
    await queryInterface.addColumn('subscriptions', 'last_receipt_no', { type: Sequelize.STRING(50), allowNull: true });
    await queryInterface.addColumn('subscriptions', 'renewal_history', { type: Sequelize.JSON, allowNull: true });
    await queryInterface.changeColumn('subscriptions', 'status', {
      type: Sequelize.ENUM('pending', 'trialing', 'active', 'past_due', 'canceled', 'expired', 'unpaid', 'inactive', 'cancel', 'switched'),
      allowNull: false, defaultValue: 'pending',
    });
  },
  async down() { throw new Error('Use a reviewed data-preserving rollback plan for subscriptions.'); },
};
