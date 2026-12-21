'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('subscriptions');

    async function addColumnIfMissing(colName, definition) {
      if (!table[colName]) {
        await queryInterface.addColumn('subscriptions', colName, definition);
      }
    }

    await addColumnIfMissing('billing_provider', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'manual',
    });

    await addColumnIfMissing('stripe_subscription_id', {
      type: Sequelize.STRING(120),
      allowNull: true,
      unique: true,
    });

    await addColumnIfMissing('stripe_customer_id', {
      type: Sequelize.STRING(120),
      allowNull: true,
    });

    await addColumnIfMissing('switched_to_subscription_id', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
      references: {
        model: 'subscriptions',
        key: 'subscription_id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await addColumnIfMissing('plan_name_snapshot', {
      type: Sequelize.STRING(120),
      allowNull: true,
    });

    await addColumnIfMissing('duration_months_snapshot', {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: true,
    });

    await addColumnIfMissing('final_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });

    await addColumnIfMissing('last_paid_date', {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });

    await addColumnIfMissing('last_receipt_no', {
      type: Sequelize.STRING(50),
      allowNull: true,
    });

    await addColumnIfMissing('canceled_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await addColumnIfMissing('renewal_history', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await queryInterface.changeColumn('subscriptions', 'status', {
      type: Sequelize.ENUM('active', 'inactive', 'cancel'),
      allowNull: false,
      defaultValue: 'active',
    });
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('subscriptions');

    async function removeColumnIfExists(colName) {
      if (table[colName]) {
        await queryInterface.removeColumn('subscriptions', colName);
      }
    }

    await queryInterface.changeColumn('subscriptions', 'status', {
      type: Sequelize.ENUM('active', 'inactive', 'canceled', 'expired'),
      allowNull: false,
      defaultValue: 'active',
    });

    await removeColumnIfExists('renewal_history');
    await removeColumnIfExists('canceled_at');
    await removeColumnIfExists('last_receipt_no');
    await removeColumnIfExists('last_paid_date');
    await removeColumnIfExists('final_amount_snapshot');
    await removeColumnIfExists('duration_months_snapshot');
    await removeColumnIfExists('plan_name_snapshot');
    await removeColumnIfExists('switched_to_subscription_id');
    await removeColumnIfExists('stripe_customer_id');
    await removeColumnIfExists('stripe_subscription_id');
    await removeColumnIfExists('billing_provider');
  },
};