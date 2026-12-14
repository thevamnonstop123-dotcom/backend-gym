"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "staff_work_attendance",
      {
        staff_work_attendance_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        staff_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        date: { type: "DATE", allowNull: false },
        scheduled_in: { type: "TIME", allowNull: false },
        scheduled_out: { type: "TIME", allowNull: false },
        actual_in: { type: "DATETIME(3)", allowNull: true },
        actual_out: { type: "DATETIME(3)", allowNull: true },
        status: {
          type: Sequelize.ENUM("present", "late", "absent"),
          allowNull: false,
        },
        notes: { type: Sequelize.TEXT, allowNull: true },
        recorded_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    for (const [field, table, target, name] of [
      [
        "staff_id",
        "staff",
        "staff_id",
        "staff_work_attendance_staff_id_foreign_key",
      ],
      [
        "recorded_by",
        "users",
        "user_id",
        "staff_work_attendance_recorded_by_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("staff_work_attendance", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    await queryInterface.addConstraint("staff_work_attendance", {
      fields: ["actual_in", "actual_out"],
      type: "check",
      name: "staff_work_attendance_actual_time_order_check",
      where: Sequelize.literal(
        "`actual_out` IS NULL OR `actual_in` IS NULL OR `actual_out` >= `actual_in`",
      ),
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("staff_work_attendance");
  },
};
