'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('payments');

    async function addColumnIfMissing(colName, definition) {
      if (!table[colName]) {
        await queryInterface.addColumn('payments', colName, definition);
      }
    }

    await addColumnIfMissing('remaining_amount', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.0,
    });

    await addColumnIfMissing('payment_proof_url', {
      type: Sequelize.TEXT('long'),
      allowNull: true,
    });

    await addColumnIfMissing('settled_from_payment_id', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
      references: {
        model: 'payments',
        key: 'payment_id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await addColumnIfMissing('settled_from_receipt_no', {
      type: Sequelize.STRING(50),
      allowNull: true,
    });

    await addColumnIfMissing('mobile_provider', {
      type: Sequelize.STRING(30),
      allowNull: true,
    });

    await addColumnIfMissing('reference_id', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });

    await addColumnIfMissing('item_name_snapshot', {
      type: Sequelize.STRING(150),
      allowNull: true,
    });

    await addColumnIfMissing('promo_code_snapshot', {
      type: Sequelize.STRING(50),
      allowNull: true,
    });

    await addColumnIfMissing('base_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });

    await addColumnIfMissing('discount_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });

    await addColumnIfMissing('paid_amount_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });

    await addColumnIfMissing('receipt_printed', {
      type: Sequelize.TINYINT(1),
      allowNull: false,
      defaultValue: 0,
    });

    await addColumnIfMissing('print_count', {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    });

    await queryInterface.changeColumn('payments', 'payment_type', {
      type: Sequelize.ENUM('membership', 'registration', 'daily', 'class'),
      allowNull: false,
      defaultValue: 'membership',
    });

    await queryInterface.changeColumn('payments', 'status', {
      type: Sequelize.ENUM('pending', 'partial', 'paid', 'failed', 'refunded'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('payments');

    async function removeColumnIfExists(colName) {
      if (table[colName]) {
        await queryInterface.removeColumn('payments', colName);
      }
    }

    await queryInterface.changeColumn('payments', 'status', {
      type: Sequelize.ENUM('pending', 'paid', 'failed', 'refunded'),
      allowNull: false,
      defaultValue: 'pending',
    });

    await queryInterface.changeColumn('payments', 'payment_type', {
      type: Sequelize.ENUM('membership', 'registration', 'daily'),
      allowNull: false,
      defaultValue: 'membership',
    });

    await removeColumnIfExists('print_count');
    await removeColumnIfExists('receipt_printed');
    await removeColumnIfExists('paid_amount_snapshot');
    await removeColumnIfExists('discount_amount_snapshot');
    await removeColumnIfExists('base_amount_snapshot');
    await removeColumnIfExists('promo_code_snapshot');
    await removeColumnIfExists('item_name_snapshot');
    await removeColumnIfExists('reference_id');
    await removeColumnIfExists('mobile_provider');
    await removeColumnIfExists('settled_from_receipt_no');
    await removeColumnIfExists('settled_from_payment_id');
    await removeColumnIfExists('payment_proof_url');
    await removeColumnIfExists('remaining_amount');
  },
};