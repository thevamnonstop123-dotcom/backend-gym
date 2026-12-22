'use strict';

// Recover only the fields absent from the baseline payment table.
module.exports = {
  async up(q, S) {
    await q.addColumn('payments', 'remaining_amount', { type: S.DECIMAL(12, 2), allowNull: false, defaultValue: 0.0 });
    await q.addColumn('payments', 'payment_proof_url', { type: S.TEXT('long'), allowNull: true });
    await q.addColumn('payments', 'settled_from_payment_id', { type: S.BIGINT.UNSIGNED, allowNull: true, references: { model: 'payments', key: 'payment_id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' });
    await q.addColumn('payments', 'settled_from_receipt_no', { type: S.STRING(50), allowNull: true });
    await q.addColumn('payments', 'mobile_provider', { type: S.STRING(30), allowNull: true });
    await q.changeColumn('payments', 'item_name_snapshot', { type: S.STRING(150), allowNull: true });
    await q.changeColumn('payments', 'payment_type', { type: S.ENUM('membership', 'registration', 'daily', 'class'), allowNull: false, defaultValue: 'membership' });
  },
  async down() { throw new Error('Use a reviewed data-preserving rollback plan for payment data.'); },
};
