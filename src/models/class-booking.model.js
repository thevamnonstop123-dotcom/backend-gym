"use strict";
module.exports = (s, D) =>
  s.define(
    "ClassBooking",
    {
      bookingId: {
        type: D.BIGINT.UNSIGNED,
        field: "booking_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      classId: {
        type: D.INTEGER.UNSIGNED,
        field: "class_id",
        allowNull: false,
      },
      memberId: {
        type: D.BIGINT.UNSIGNED,
        field: "member_id",
        allowNull: false,
      },
      bookedBy: {
        type: D.INTEGER.UNSIGNED,
        field: "booked_by",
        allowNull: false,
      },
      status: {
        type: D.ENUM("booked", "cancelled", "no_show"),
        allowNull: false,
        defaultValue: "booked",
      },
      bookedAt: {
        type: D.DATE(3),
        field: "booked_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP(3)"),
      },
      cancelledAt: { type: D.DATE(3), field: "cancelled_at", allowNull: true },
      cancelledBy: {
        type: D.INTEGER.UNSIGNED,
        field: "cancelled_by",
        allowNull: true,
      },
    },
    { tableName: "class_bookings", timestamps: false },
  );
