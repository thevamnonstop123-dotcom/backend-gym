'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('payments');
    const columns = [
      ['verification_status', { type: Sequelize.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: false, defaultValue: 'pending' }],
      ['verified_by_user_id', { type: Sequelize.INTEGER.UNSIGNED, allowNull: true }],
      ['verified_by_name', { type: Sequelize.STRING(150), allowNull: true }],
      ['verified_at', { type: Sequelize.DATE, allowNull: true }],
      ['rejected_by_user_id', { type: Sequelize.INTEGER.UNSIGNED, allowNull: true }],
      ['rejected_at', { type: Sequelize.DATE, allowNull: true }],
      ['verification_note', { type: Sequelize.TEXT, allowNull: true }],
      ['updated_at', { type: Sequelize.DATE, allowNull: true }],
    ];
    for (const [name, definition] of columns) {
      if (!table[name]) await queryInterface.addColumn('payments', name, definition);
    }
    const indexes = await queryInterface.showIndex('payments');
    if (!indexes.some((index) => index.name === 'idx_payments_verification_created')) {
      await queryInterface.addIndex('payments', ['verification_status', 'created_at'], { name: 'idx_payments_verification_created' });
    }
    if (!indexes.some((index) => index.name === 'idx_payments_settled_from')) {
      await queryInterface.addIndex('payments', ['settled_from_payment_id'], { name: 'idx_payments_settled_from' });
    }
    if (!indexes.some((index) => index.name === 'idx_payments_type_paid_at')) {
      await queryInterface.addIndex('payments', ['payment_type', 'paid_at'], { name: 'idx_payments_type_paid_at' });
    }
    await queryInterface.createTable('payment_verification_logs', {
      log_id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      payment_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
      action: { type: Sequelize.ENUM('verify', 'reject', 'flag', 'bulk_verify', 'recheck_on_settle'), allowNull: false },
      from_status: { type: Sequelize.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: true },
      to_status: { type: Sequelize.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: false },
      note: { type: Sequelize.TEXT, allowNull: true },
      actor_user_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      actor_name: { type: Sequelize.STRING(150), allowNull: true },
      actor_role: { type: Sequelize.STRING(40), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });
    await queryInterface.addIndex('payment_verification_logs', ['payment_id', 'created_at'], { name: 'idx_payment_verification_logs_payment_created' });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('payment_verification_logs');
    for (const name of ['idx_payments_type_paid_at', 'idx_payments_settled_from', 'idx_payments_verification_created']) {
      const indexes = await queryInterface.showIndex('payments');
      if (indexes.some((index) => index.name === name)) await queryInterface.removeIndex('payments', name);
    }
    const table = await queryInterface.describeTable('payments');
    for (const name of ['updated_at', 'verification_note', 'rejected_at', 'rejected_by_user_id', 'verified_at', 'verified_by_name', 'verified_by_user_id', 'verification_status']) {
      if (table[name]) await queryInterface.removeColumn('payments', name);
    }
  },
};
