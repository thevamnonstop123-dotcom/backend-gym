"use strict";

function toMyanmarDateOnly(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

module.exports = { toMyanmarDateOnly };

function parseDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Invalid business date.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Invalid business date.');
  return date;
}

function effectiveStartDate(settledAt, scheduledDate) {
  const today = toMyanmarDateOnly(settledAt);
  if (!scheduledDate) return today;
  parseDateOnly(scheduledDate);
  return scheduledDate > today ? scheduledDate : today;
}

function inclusiveEndDate(start, { days, months } = {}) {
  const date = parseDateOnly(start);
  if ((days === undefined) === (months === undefined)) throw new RangeError('Choose days or months.');
  const duration = days ?? months;
  if (!Number.isSafeInteger(duration) || duration < 1) throw new RangeError('Invalid duration.');
  if (days !== undefined) date.setUTCDate(date.getUTCDate() + days - 1);
  else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay) - 1);
  }
  return date.toISOString().slice(0, 10);
}

module.exports.effectiveStartDate = effectiveStartDate;
module.exports.inclusiveEndDate = inclusiveEndDate;

function effectiveStartInstant(settledAt, scheduled) {
  let scheduledDay = null;
  if (scheduled != null && scheduled !== '') {
    if (typeof scheduled === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(scheduled)) scheduledDay = scheduled;
    else {
      const value = new Date(scheduled);
      if (Number.isNaN(value.getTime())) throw new RangeError('Invalid scheduled start.');
      scheduledDay = toMyanmarDateOnly(value);
    }
  }
  const day = effectiveStartDate(settledAt, scheduledDay);
  return day > toMyanmarDateOnly(settledAt) ? new Date(`${day}T00:00:00+06:30`) : new Date(settledAt);
}
module.exports.effectiveStartInstant = effectiveStartInstant;
