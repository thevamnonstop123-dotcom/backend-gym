'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('subscriptions');
    if (!tableDesc.subscription_code) {
      await queryInterface.addColumn('subscriptions', 'subscription_code', {
        type: Sequelize.STRING(30),
        allowNull: true,
        unique: true,
        after: 'subscription_id',
      });
    }
  },

  async down(queryInterface) {
    const tableDesc = await queryInterface.describeTable('subscriptions');
    if (tableDesc.subscription_code) {
      await queryInterface.removeColumn('subscriptions', 'subscription_code');
    }
  },
};