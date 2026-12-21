"use strict";

const { Op } = require("sequelize");
const { Guest } = require("../models");

function toDateOnly(value = new Date()) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) {
      return value;
    }
    const err = new TypeError("A valid date is required to expire guest access.");
    err.statusCode = 400;
    throw err;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    const err = new TypeError("A valid date is required to expire guest access.");
    err.statusCode = 400;
    throw err;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function expireDailyPassGuests(today = new Date()) {
  return Guest.update(
    { status: "inactive" },
    {
      where: {
        status: "active",
        guestType: { [Op.in]: ["daily_pass", "both"] },
        activeUntil: { [Op.lt]: toDateOnly(today) },
      },
    },
  );
}

module.exports = { expireDailyPassGuests, toDateOnly };
