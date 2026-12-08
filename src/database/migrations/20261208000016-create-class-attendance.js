"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "class_attendance",
      {
        class_attendance_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        attendance_date: { type: "DATE", allowNull: false },
        class_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        member_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        guest_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        booking_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        checked_in_at: { type: "DATETIME(3)", allowNull: true },
        status: {
          type: Sequelize.ENUM("attended", "missed", "cancelled"),
          allowNull: false,
        },
        recorded_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    for (const [fields, name] of [
      [
        ["class_id", "attendance_date", "member_id"],
        "class_attendance_class_date_member_unique",
      ],
      [
        ["class_id", "attendance_date", "guest_id"],
        "class_attendance_class_date_guest_unique",
      ],
      [["booking_id"], "class_attendance_booking_id_unique"],
    ])
      await queryInterface.addConstraint("class_attendance", {
        fields,
        type: "unique",
        name,
      });
    for (const [field, table, target, name] of [
      [
        "class_id",
        "gym_classes",
        "class_id",
        "class_attendance_class_id_foreign_key",
      ],
      [
        "member_id",
        "members",
        "member_id",
        "class_attendance_member_id_foreign_key",
      ],
      [
        "guest_id",
        "guests",
        "guest_id",
        "class_attendance_guest_id_foreign_key",
      ],
      [
        "booking_id",
        "class_bookings",
        "booking_id",
        "class_attendance_booking_id_foreign_key",
      ],
      [
        "recorded_by",
        "users",
        "user_id",
        "class_attendance_recorded_by_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("class_attendance", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
    await queryInterface.addConstraint("class_attendance", {
      fields: ["member_id", "guest_id"],
      type: "check",
      name: "class_attendance_exactly_one_participant_check",
      where: Sequelize.literal(
        "(`member_id` IS NOT NULL AND `guest_id` IS NULL) OR (`member_id` IS NULL AND `guest_id` IS NOT NULL)",
      ),
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("class_attendance");
  },
};
