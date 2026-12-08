"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "gym_member_attendances",
      {
        attendance_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        member_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        checked_in_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        checked_out_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        check_in_at: { type: "DATETIME(3)", allowNull: false },
        check_out_at: { type: "DATETIME(3)", allowNull: true },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    for (const [field, table, target, name] of [
      [
        "member_id",
        "members",
        "member_id",
        "gym_member_attendances_member_id_foreign_key",
      ],
      [
        "checked_in_by",
        "users",
        "user_id",
        "gym_member_attendances_checked_in_by_foreign_key",
      ],
      [
        "checked_out_by",
        "users",
        "user_id",
        "gym_member_attendances_checked_out_by_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("gym_member_attendances", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    await queryInterface.addConstraint("gym_member_attendances", {
      fields: ["check_in_at", "check_out_at"],
      type: "check",
      name: "gym_member_attendances_time_order_check",
      where: Sequelize.literal(
        "`check_out_at` IS NULL OR `check_out_at` >= `check_in_at`",
      ),
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("gym_member_attendances");
  },
};
