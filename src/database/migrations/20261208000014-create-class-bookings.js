"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "class_bookings",
      {
        booking_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true,
        },
        class_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        member_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        booked_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        status: {
          type: Sequelize.ENUM("booked", "cancelled", "no_show"),
          allowNull: false,
          defaultValue: "booked",
        },
        booked_at: {
          type: "DATETIME(3)",
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
        },
        cancelled_at: { type: "DATETIME(3)", allowNull: true },
        cancelled_by: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_general_ci" },
    );
    for (const [field, table, target, name] of [
      [
        "class_id",
        "gym_classes",
        "class_id",
        "class_bookings_class_id_foreign_key",
      ],
      [
        "member_id",
        "members",
        "member_id",
        "class_bookings_member_id_foreign_key",
      ],
      ["booked_by", "users", "user_id", "class_bookings_booked_by_foreign_key"],
      [
        "cancelled_by",
        "users",
        "user_id",
        "class_bookings_cancelled_by_foreign_key",
      ],
    ])
      await queryInterface.addConstraint("class_bookings", {
        fields: [field],
        type: "foreign key",
        name,
        references: { table, field: target },
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
      });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("class_bookings");
  },
};
