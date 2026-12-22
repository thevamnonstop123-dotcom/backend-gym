'use strict';

// Add Baka's missing payment fields while preserving historical values.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('payments', 'stripe_invoice_id', { type: Sequelize.STRING(120), allowNull: true });
    await queryInterface.addColumn('payments', 'stripe_payment_intent_id', { type: Sequelize.STRING(120), allowNull: true });
    await queryInterface.addColumn('payments', 'payment_proof_url', { type: Sequelize.TEXT('long'), allowNull: true });
    await queryInterface.addColumn('payments', 'settled_from_payment_id', {
      type: Sequelize.BIGINT.UNSIGNED, allowNull: true,
      references: { model: 'payments', key: 'payment_id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('payments', 'settled_from_receipt_no', { type: Sequelize.STRING(50), allowNull: true });
    await queryInterface.addColumn('payments', 'mobile_provider', { type: Sequelize.STRING(30), allowNull: true });
    await queryInterface.changeColumn('payments', 'item_name_snapshot', { type: Sequelize.STRING(150), allowNull: true });
    await queryInterface.changeColumn('payments', 'payment_type', {
      type: Sequelize.ENUM('membership', 'registration', 'daily', 'class'), allowNull: false,
    });
  },
  async down() { throw new Error('Use a reviewed data-preserving rollback plan for payments.'); },
};
