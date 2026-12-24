'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('Announcement', {
  announcementId: { type: DataTypes.BIGINT.UNSIGNED, field: 'announcement_id', primaryKey: true, autoIncrement: true },
  code: { type: DataTypes.STRING(20), allowNull: false }, parentId: { type: DataTypes.BIGINT.UNSIGNED, field: 'parent_id' },
  versionNo: { type: DataTypes.INTEGER.UNSIGNED, field: 'version_no', allowNull: false, defaultValue: 1 },
  isCurrent: { type: DataTypes.BOOLEAN, field: 'is_current', allowNull: false, defaultValue: true },
  title: { type: DataTypes.STRING(200), allowNull: false }, category: { type: DataTypes.STRING(80), allowNull: false },
  audiences: { type: DataTypes.JSON, allowNull: false }, body: { type: DataTypes.TEXT, allowNull: false },
  effectiveFrom: { type: DataTypes.DATEONLY, field: 'effective_from', allowNull: false },
  publishedAt: { type: DataTypes.DATE(3), field: 'published_at' }, restoredFromVersion: { type: DataTypes.INTEGER.UNSIGNED, field: 'restored_from_version' },
  status: { type: DataTypes.ENUM('active', 'archived'), allowNull: false, defaultValue: 'active' },
  createdBy: { type: DataTypes.INTEGER.UNSIGNED, field: 'created_by', allowNull: false },
  createdAt: { type: DataTypes.DATE(3), field: 'created_at' }, updatedAt: { type: DataTypes.DATE(3), field: 'updated_at' }
}, { tableName: 'announcements', timestamps: false });
