'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // 1. subscriptions table
      await queryInterface.addColumn(
        'subscriptions',
        'stripe_customer_id',
        { type: Sequelize.STRING(100), allowNull: true, after: 'stripe_subscription_id' },
        { transaction }
      );
      await queryInterface.addColumn(
        'subscriptions',
        'current_period_start',
        { type: Sequelize.DATE, allowNull: true, after: 'end_date' },
        { transaction }
      );
      await queryInterface.addColumn(
        'subscriptions',
        'current_period_end',
        { type: Sequelize.DATE, allowNull: true, after: 'current_period_start' },
        { transaction }
      );
      await queryInterface.addColumn(
        'subscriptions',
        'cancel_at_period_end',
        { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false, after: 'canceled_at' },
        { transaction }
      );

      // 2. payments table
      await queryInterface.addColumn(
        'payments',
        'stripe_invoice_id',
        { type: Sequelize.STRING(120), allowNull: true, after: 'reference_id' },
        { transaction }
      );
      await queryInterface.addColumn(
        'payments',
        'stripe_payment_intent_id',
        { type: Sequelize.STRING(120), allowNull: true, after: 'stripe_invoice_id' },
        { transaction }
      );

      // 3. promotions table
      await queryInterface.addColumn(
        'promotions',
        'discount_type',
        {
          type: Sequelize.ENUM('none', 'percentage', 'fixed'),
          allowNull: false,
          defaultValue: 'none',
          after: 'used_count',
        },
        { transaction }
      );
      await queryInterface.addColumn(
        'promotions',
        'discount_value',
        { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00, after: 'discount_type' },
        { transaction }
      );

      // 4. gym_classes table
      await queryInterface.addColumn(
        'gym_classes',
        'booked_count',
        { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0, after: 'capacity' },
        { transaction }
      );

      // 5. expenses table
      await queryInterface.addColumn(
        'expenses',
        'payment_method',
        { type: Sequelize.STRING(40), allowNull: true, after: 'amount' },
        { transaction }
      );
      await queryInterface.addColumn(
        'expenses',
        'reference_no',
        { type: Sequelize.STRING(100), allowNull: true, after: 'payment_method' },
        { transaction }
      );

      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.removeColumn('expenses', 'reference_no', { transaction });
      await queryInterface.removeColumn('expenses', 'payment_method', { transaction });
      await queryInterface.removeColumn('gym_classes', 'booked_count', { transaction });
      await queryInterface.removeColumn('promotions', 'discount_value', { transaction });
      await queryInterface.removeColumn('promotions', 'discount_type', { transaction });
      await queryInterface.removeColumn('payments', 'stripe_payment_intent_id', { transaction });
      await queryInterface.removeColumn('payments', 'stripe_invoice_id', { transaction });
      await queryInterface.removeColumn('subscriptions', 'cancel_at_period_end', { transaction });
      await queryInterface.removeColumn('subscriptions', 'current_period_end', { transaction });
      await queryInterface.removeColumn('subscriptions', 'current_period_start', { transaction });
      await queryInterface.removeColumn('subscriptions', 'stripe_customer_id', { transaction });

      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};