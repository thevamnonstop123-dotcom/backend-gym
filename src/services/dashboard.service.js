'use strict';

const { QueryTypes } = require('sequelize');
const db = require('../models');
const { toMyanmarDateOnly } = require('../utils/dateTime');

const financeUnavailable = () => ({
  status: 'unavailable', total: null, monthly: null, currency: 'MMK',
  reason: 'PAYMENT_RECONCILIATION_UNAVAILABLE'
});

function count(value) {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0) throw new RangeError('Dashboard count exceeds safe range');
  return result;
}

async function select(sql, replacements) {
  return db.sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
}

async function classMetrics(now, trainerId, includeScheduled) {
  const scope = trainerId == null ? '' : ' AND c.trainer_id = :trainerId';
  const params = { now, trainerId };
  const summary = includeScheduled ? (await select(`SELECT COUNT(*) AS scheduled FROM gym_classes c
    WHERE c.status = 'scheduled' AND c.starts_at > :now${scope}`, params))[0] : null;
  const rows = await select(`SELECT ranked.class_id, ranked.name, ranked.bookings, ranked.total_bookings
    FROM (SELECT c.class_id, c.name, COUNT(*) AS bookings,
      SUM(COUNT(*)) OVER () AS total_bookings
      FROM gym_classes c JOIN class_bookings b ON b.class_id = c.class_id
      WHERE c.status = 'scheduled' AND c.starts_at > :now AND b.status = 'booked'${scope}
      GROUP BY c.class_id, c.name) ranked
    ORDER BY ranked.bookings DESC, ranked.name ASC, ranked.class_id ASC LIMIT 3`, params);
  const total = rows.length ? count(rows[0].total_bookings) : 0;
  const popular = rows.map(row => ({ classId: String(row.class_id), name: row.name, bookings: count(row.bookings) }));
  return {
    ...(includeScheduled ? { scheduled: count(summary.scheduled) } : {}),
    activeBookings: total,
    popular,
    otherBookings: total - popular.reduce((sum, row) => sum + row.bookings, 0)
  };
}

async function getDashboard(user, now = new Date()) {
  const role = user?.role?.name;
  const data = { asOf: now.toISOString(), timeZone: 'Asia/Yangon' };
  if (role === 'Admin' || role === 'Accountant') data.finance = financeUnavailable();
  if (role === 'Trainer') {
    const trainer = await db.Trainer.findOne({
      attributes: ['trainerId'],
      include: [{ model: db.Staff, as: 'staff', attributes: [], where: { userId: user.userId }, required: true }]
    });
    data.classes = trainer ? await classMetrics(now, trainer.trainerId, false) : { activeBookings: 0, popular: [], otherBookings: 0 };
    return data;
  }
  if (role === 'Accountant') return data;
  if (role !== 'Admin' && role !== 'Receptionist') throw new Error('Unsupported dashboard role');

  const today = toMyanmarDateOnly(now);
  const start = new Date(`${today}T00:00:00+06:30`);
  const end = new Date(start.getTime() + 8 * 86400000);
  const params = { now, start, end };
  const valid = `s.status = 'active' AND (s.start_date IS NULL OR s.start_date <= :now)
    AND (s.end_date IS NULL OR s.end_date >= :now)`;
  const expiring = `m.status = 'active' AND ${valid} AND s.end_date >= :start AND s.end_date < :end`;
  const [members] = await select('SELECT COUNT(*) AS registered FROM members', params);
  // The member's status is part of the existing gym access eligibility rule.
  const [active] = await select(`SELECT COUNT(DISTINCT m.member_id) AS total FROM members m
    JOIN subscriptions s ON s.member_id = m.member_id WHERE m.status = 'active' AND ${valid}`, params);
  const [occupancy] = await select('SELECT COUNT(DISTINCT member_id) AS total FROM gym_member_attendances WHERE check_out_at IS NULL', params);
  const [expiry] = await select(`SELECT COUNT(DISTINCT m.member_id) AS total FROM subscriptions s
    JOIN members m ON m.member_id = s.member_id WHERE ${expiring}`, params);
  const followUps = await select(`SELECT s.subscription_id AS subscriptionId, s.subscription_code AS subscriptionCode,
    m.member_id AS memberId, m.full_name AS memberName, s.plan_name_snapshot AS planName, s.end_date AS endDate
    FROM subscriptions s JOIN members m ON m.member_id = s.member_id WHERE ${expiring}
    ORDER BY s.end_date ASC, s.subscription_id ASC LIMIT 11`, params);
  data.members = { active: count(active.total), registered: count(members.registered) };
  data.attendance = { currentlyCheckedIn: count(occupancy.total) };
  data.subscriptions = { expiringMembers: count(expiry.total), followUps: followUps.slice(0, 10).map(row => ({ ...row, subscriptionId: String(row.subscriptionId), memberId: String(row.memberId) })), hasMore: followUps.length > 10 };
  data.classes = await classMetrics(now, null, true);
  return data;
}

module.exports = { getDashboard };
