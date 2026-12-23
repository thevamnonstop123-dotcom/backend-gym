"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "Guest",
    {
      guestId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "guest_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      fullName: {
        type: DataTypes.STRING(120),
        field: "full_name",
        allowNull: false,
      },
      phone: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      guestType: {
        type: DataTypes.ENUM("daily_pass", "class", "both"),
        field: "guest_type",
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("active", "inactive", "blocked"),
        allowNull: false,
        defaultValue: "active",
      },
      activeUntil: {
        type: DataTypes.DATEONLY,
        field: "active_until",
        allowNull: true,
      },
      visitCount: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: "visit_count",
        allowNull: false,
        defaultValue: 0,
      },
      lastVisitedAt: {
        type: DataTypes.DATE,
        field: "last_visited_at",
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        field: "created_at",
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: "updated_at",
        allowNull: true,
        defaultValue: sequelize.literal("CURRENT_TIMESTAMP"),
      },
    },
    {
      tableName: "guests",
      timestamps: false,
      indexes: [{ unique: true, name: "guests_full_name_phone_unique", fields: ["full_name", "phone"] }],
    },
  );
