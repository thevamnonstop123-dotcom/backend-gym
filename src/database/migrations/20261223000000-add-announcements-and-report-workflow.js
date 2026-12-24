'use strict';

module.exports = {
  async up(q, S) {
    // Keep the existing staff_reports columns and legacy enum values so current consumers continue to work.
    await q.addColumn('staff_reports', 'code', { type: S.STRING(20), allowNull: true, unique: true });
    await q.addColumn('staff_reports', 'submitted_role', { type: S.STRING(40), allowNull: true });
    await q.addColumn('staff_reports', 'attachments', { type: S.JSON, allowNull: true });
    await q.changeColumn('staff_reports', 'report_type', { type: S.STRING(80), allowNull: false });
    await q.changeColumn('staff_reports', 'status', { type: S.ENUM('submitted', 'reviewed', 'confirmed', 'rejected', 'pending', 'needs_info', 'approved'), allowNull: false, defaultValue: 'pending' });
    await q.createTable('announcements', {
      announcement_id: { type: S.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      code: { type: S.STRING(20), allowNull: false }, parent_id: { type: S.BIGINT.UNSIGNED, allowNull: true },
      version_no: { type: S.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 }, is_current: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
      title: { type: S.STRING(200), allowNull: false }, category: { type: S.STRING(80), allowNull: false }, audiences: { type: S.JSON, allowNull: false }, body: { type: S.TEXT, allowNull: false },
      effective_from: { type: S.DATEONLY, allowNull: false }, published_at: { type: S.DATE(3), allowNull: true }, restored_from_version: { type: S.INTEGER.UNSIGNED, allowNull: true },
      status: { type: S.ENUM('active', 'archived'), allowNull: false, defaultValue: 'active' }, created_by: { type: S.INTEGER.UNSIGNED, allowNull: false },
      created_at: { type: S.DATE(3), allowNull: false, defaultValue: S.literal('CURRENT_TIMESTAMP(3)') },
      updated_at: { type: 'DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)' }
    });
    for (const [fields, type, name, references, onDelete] of [
      [['code', 'version_no'], 'unique', 'announcements_code_version_unique', null, null],
      [['parent_id'], 'foreign key', 'announcements_parent_fk', ['announcements', 'announcement_id'], 'RESTRICT'],
      [['created_by'], 'foreign key', 'announcements_created_by_fk', ['users', 'user_id'], 'RESTRICT']
    ]) {
      const constraint = { fields, type, name };
      if (references) Object.assign(constraint, { references: { table: references[0], field: references[1] }, onDelete, onUpdate: 'CASCADE' });
      await q.addConstraint('announcements', constraint);
    }
    await q.addIndex('announcements', ['is_current', 'status', 'category']);
    await q.createTable('announcement_acknowledgements', {
      acknowledgement_id: { type: S.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      announcement_id: { type: S.BIGINT.UNSIGNED, allowNull: false }, user_id: { type: S.INTEGER.UNSIGNED, allowNull: false }, role_snapshot: { type: S.STRING(40), allowNull: false },
      seen_at: { type: S.DATE(3), allowNull: true }, acknowledged_at: { type: S.DATE(3), allowNull: true }, ack_note: { type: S.STRING(500), allowNull: true },
      created_at: { type: S.DATE(3), allowNull: false, defaultValue: S.literal('CURRENT_TIMESTAMP(3)') }, updated_at: { type: 'DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)' }
    });
    await q.addConstraint('announcement_acknowledgements', { fields: ['announcement_id', 'user_id'], type: 'unique', name: 'announcement_ack_user_unique' });
    await q.addConstraint('announcement_acknowledgements', { fields: ['announcement_id'], type: 'foreign key', name: 'announcement_ack_announcement_fk', references: { table: 'announcements', field: 'announcement_id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' });
    await q.addConstraint('announcement_acknowledgements', { fields: ['user_id'], type: 'foreign key', name: 'announcement_ack_user_fk', references: { table: 'users', field: 'user_id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' });
    await q.createTable('staff_report_replies', {
      reply_id: { type: S.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false }, report_id: { type: S.BIGINT.UNSIGNED, allowNull: false },
      sender_id: { type: S.INTEGER.UNSIGNED, allowNull: false }, sender_role: { type: S.STRING(40), allowNull: false }, message: { type: S.TEXT, allowNull: false },
      status_changed_to: { type: S.STRING(30), allowNull: true }, created_at: { type: S.DATE(3), allowNull: false, defaultValue: S.literal('CURRENT_TIMESTAMP(3)') }
    });
    await q.addConstraint('staff_report_replies', { fields: ['report_id'], type: 'foreign key', name: 'staff_report_replies_report_fk', references: { table: 'staff_reports', field: 'report_id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' });
    await q.addConstraint('staff_report_replies', { fields: ['sender_id'], type: 'foreign key', name: 'staff_report_replies_sender_fk', references: { table: 'users', field: 'user_id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    await q.addIndex('staff_report_replies', ['report_id', 'created_at']);
  },
  async down(q, S) {
    await q.dropTable('staff_report_replies'); await q.dropTable('announcement_acknowledgements'); await q.dropTable('announcements');
    await q.removeColumn('staff_reports', 'attachments'); await q.removeColumn('staff_reports', 'submitted_role'); await q.removeColumn('staff_reports', 'code');
    await q.changeColumn('staff_reports', 'report_type', { type: S.ENUM('class_timetable', 'attendance', 'expense', 'incident', 'general'), allowNull: false });
    await q.changeColumn('staff_reports', 'status', { type: S.ENUM('submitted', 'reviewed', 'confirmed', 'rejected'), allowNull: false, defaultValue: 'submitted' });
  }
};
