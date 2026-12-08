"use strict";
module.exports = (s, D) =>
  s.define(
    "GymClass",
    {
      classId: {
        type: D.INTEGER.UNSIGNED,
        field: "class_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      trainerId: {
        type: D.INTEGER.UNSIGNED,
        field: "trainer_id",
        allowNull: false,
      },
      createdBy: {
        type: D.INTEGER.UNSIGNED,
        field: "created_by",
        allowNull: false,
      },
      name: { type: D.STRING(120), allowNull: false },
      startsAt: { type: D.DATE(3), field: "starts_at", allowNull: false },
      endsAt: { type: D.DATE(3), field: "ends_at", allowNull: false },
      capacity: { type: D.INTEGER.UNSIGNED, allowNull: false },
      status: {
        type: D.ENUM("scheduled", "active", "completed", "cancelled"),
        allowNull: false,
        defaultValue: "scheduled",
      },
      location: { type: D.STRING(100), allowNull: true },
      createdAt: {
        type: D.DATE(3),
        field: "created_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP(3)"),
      },
      updatedAt: {
        type: D.DATE(3),
        field: "updated_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP(3)"),
      },
    },
    { tableName: "gym_classes", timestamps: false },
  );
