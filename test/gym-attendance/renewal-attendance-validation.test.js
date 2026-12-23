'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');

const models = require('../../src/models');
const { checkIn } = require('../../src/services/gym-attendance.service');

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function matchesExpectedValue(actual, expected) {
  if (expected === null) return actual == null;
  if (expected && typeof expected === 'object') {
    if (Op.lte in expected) {
      return actual != null && new Date(actual).getTime() <= new Date(expected[Op.lte]).getTime();
    }
    if (Op.gte in expected) {
      return actual != null && new Date(actual).getTime() >= new Date(expected[Op.gte]).getTime();
    }
  }
  return actual === expected;
}

function matchesWhere(row, where = {}) {
  for (const [key, value] of Object.entries(where)) {
    if (key === 'member_id' || key === 'status') {
      if (row[key] !== value) return false;
    }
  }
  const andConditions = where[Op.and] || [];
  return andConditions.every((condition) => {
    const orConditions = condition[Op.or];
    if (!Array.isArray(orConditions)) return true;
    return orConditions.some((branch) =>
      Object.entries(branch).every(([field, expected]) =>
        matchesExpectedValue(row[field], expected)
      )
    );
  });
}

function installAttendanceMocks(t, subscriptionRow) {
  const saved = {
    transaction: models.sequelize.transaction,
    memberFindByPk: models.Member.findByPk,
    subscriptionFindOne: models.Subscription.findOne,
    attendanceFindOne: models.GymMemberAttendance.findOne,
    attendanceCreate: models.GymMemberAttendance.create,
  };
  t.after(() => {
    models.sequelize.transaction = saved.transaction;
    models.Member.findByPk = saved.memberFindByPk;
    models.Subscription.findOne = saved.subscriptionFindOne;
    models.GymMemberAttendance.findOne = saved.attendanceFindOne;
    models.GymMemberAttendance.create = saved.attendanceCreate;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });
  models.Member.findByPk = async () => ({ member_id: 4, status: 'active' });
  models.Subscription.findOne = async (options) => {
    if (subscriptionRow && matchesWhere(subscriptionRow, options.where)) {
      return subscriptionRow;
    }
    return null;
  };
  models.GymMemberAttendance.findOne = async () => null;
  models.GymMemberAttendance.create = async (input) => input;
}

test('future-only active subscription remains rejected by gym attendance validation', async (t) => {
  const now = new Date();
  installAttendanceMocks(t, {
    subscription_id: 4,
    member_id: 4,
    status: 'active',
    start_date: addDays(now, 1),
    end_date: addDays(now, 31),
  });

  await assert.rejects(
    checkIn(4, 1),
    (error) =>
      error.code === 'SUBSCRIPTION_INVALID' && error.status === 403
  );
});

test('expired active subscription remains rejected by gym attendance validation', async (t) => {
  const now = new Date();
  installAttendanceMocks(t, {
    subscription_id: 4,
    member_id: 4,
    status: 'active',
    start_date: addDays(now, -40),
    end_date: addDays(now, -10),
  });

  await assert.rejects(
    checkIn(4, 1),
    (error) =>
      error.code === 'SUBSCRIPTION_INVALID' && error.status === 403
  );
});

test('continuous renewal period (start in past, extended end in future) keeps gym access valid', async (t) => {
  const now = new Date();
  installAttendanceMocks(t, {
    subscription_id: 4,
    member_id: 4,
    status: 'active',
    start_date: addDays(now, -20),
    end_date: addDays(now, 40),
  });

  const result = await checkIn(4, 1);
  assert.equal(result.memberId, 4);
  assert.equal(result.checkedInBy, 1);
});
