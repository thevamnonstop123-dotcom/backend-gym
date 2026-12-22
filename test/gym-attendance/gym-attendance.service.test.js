
'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');

const models = require('../../src/models');

const {
  checkIn,
  checkOut,
  listAttendances,
  getAttendance
} = require('../../src/services/gym-attendance.service');

test('Gym Attendance service exports all required methods', () => {
  assert.equal(typeof checkIn, 'function');
  assert.equal(typeof checkOut, 'function');
  assert.equal(typeof listAttendances, 'function');
  assert.equal(typeof getAttendance, 'function');
});

test('checkIn creates a new attendance for an active member', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalFindMember = models.Member.findByPk;
  const originalFindSubscription = models.Subscription.findOne;
  const originalFindAttendance = models.GymMemberAttendance.findOne;
  const originalCreate = models.GymMemberAttendance.create;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalFindMember;
    models.Subscription.findOne = originalFindSubscription;
    models.GymMemberAttendance.findOne = originalFindAttendance;
    models.GymMemberAttendance.create = originalCreate;
  });

  const fakeTransaction = {
    LOCK: { UPDATE: 'UPDATE' }
  };

  models.sequelize.transaction = async (callback) => {
    return callback(fakeTransaction);
  };

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.Subscription.findOne = async () => ({
    subscriptionId: 1,
    status: 'active'
  });

  models.GymMemberAttendance.findOne = async () => null;

  models.GymMemberAttendance.create = async (data) => ({
    attendanceId: 1,
    ...data
  });

  const result = await checkIn(1, 2);

  assert.equal(result.attendanceId, 1);
  assert.equal(result.memberId, 1);
  assert.equal(result.checkedInBy, 2);
  assert.ok(result.checkInAt instanceof Date);
  assert.equal(result.checkOutAt, null);
});

test('checkIn rejects a member who is already checked in', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalFindMember = models.Member.findByPk;
  const originalFindSubscription = models.Subscription.findOne;
  const originalFindAttendance = models.GymMemberAttendance.findOne;
  const originalCreate = models.GymMemberAttendance.create;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalFindMember;
    models.Subscription.findOne = originalFindSubscription;
    models.GymMemberAttendance.findOne = originalFindAttendance;
    models.GymMemberAttendance.create = originalCreate;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.Subscription.findOne = async () => ({
    subscriptionId: 1,
    status: 'active'
  });

  models.GymMemberAttendance.findOne = async () => ({
    attendanceId: 10,
    memberId: 1,
    checkOutAt: null
  });

  models.GymMemberAttendance.create = async () => {
    throw new Error('Create should not be called');
  };

  await assert.rejects(
    checkIn(1, 2),
    (error) => error.code === 'ALREADY_CHECKED_IN'
  );
});

test('concurrent checkIn attempts create only one open attendance', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalFindMember = models.Member.findByPk;
  const originalFindSubscription = models.Subscription.findOne;
  const originalFindAttendance = models.GymMemberAttendance.findOne;
  const originalCreate = models.GymMemberAttendance.create;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalFindMember;
    models.Subscription.findOne = originalFindSubscription;
    models.GymMemberAttendance.findOne = originalFindAttendance;
    models.GymMemberAttendance.create = originalCreate;
  });

  let memberLockHeld = false;
  const memberLockWaiters = [];

  function acquireMemberLock() {
    if (!memberLockHeld) {
      memberLockHeld = true;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      memberLockWaiters.push(resolve);
    });
  }

  function releaseMemberLock() {
    const next = memberLockWaiters.shift();

    if (next) {
      next();
      return;
    }

    memberLockHeld = false;
  }

  models.sequelize.transaction = async (callback) => {
    const transaction = {
      LOCK: { UPDATE: 'UPDATE' }
    };

    try {
      return await callback(transaction);
    } finally {
      releaseMemberLock();
    }
  };

  models.Member.findByPk = async (_memberId, options) => {
    assert.equal(options.lock, 'UPDATE');
    await acquireMemberLock();

    return {
      memberId: 1,
      status: 'active'
    };
  };

  models.Subscription.findOne = async () => ({
    subscriptionId: 1,
    status: 'active'
  });

  let openAttendance = null;
  let createCalls = 0;

  models.GymMemberAttendance.findOne = async () => openAttendance;

  models.GymMemberAttendance.create = async (data) => {
    createCalls++;
    openAttendance = {
      attendanceId: 1,
      ...data
    };
    return openAttendance;
  };

  const results = await Promise.allSettled([
    checkIn(1, 2),
    checkIn(1, 3)
  ]);

  assert.equal(results[0].status, 'fulfilled');
  assert.equal(results[1].status, 'rejected');
  assert.equal(results[1].reason.code, 'ALREADY_CHECKED_IN');
  assert.equal(results[1].reason.status, 409);
  assert.equal(createCalls, 1);
});

test('checkOut closes an open attendance record', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalFindMember = models.Member.findByPk;
  const originalFindAttendance = models.GymMemberAttendance.findOne;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalFindMember;
    models.GymMemberAttendance.findOne = originalFindAttendance;
  });

  const fakeTransaction = {
    LOCK: { UPDATE: 'UPDATE' }
  };

  const attendance = {
    attendanceId: 10,
    memberId: 1,
    checkedInBy: 2,
    checkInAt: new Date('2026-12-10T09:00:00.000Z'),
    checkOutAt: null,
    checkedOutBy: null,
    save: async function () {
      this.saved = true;
      return this;
    }
  };

  models.sequelize.transaction = async (callback) =>
    callback(fakeTransaction);

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.GymMemberAttendance.findOne = async () => attendance;

  const result = await checkOut(1, 3);

  assert.equal(result.attendanceId, 10);
  assert.equal(result.memberId, 1);
  assert.equal(result.checkedOutBy, 3);
  assert.ok(result.checkOutAt instanceof Date);
  assert.equal(result.saved, true);
});
test('listAttendances returns attendance records', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  const records = [
    { attendanceId: 1, memberId: 1 },
    { attendanceId: 2, memberId: 2 }
  ];

  models.GymMemberAttendance.findAndCountAll = async () => ({
    rows: records,
    count: 25
  });

  const result = await listAttendances();

  assert.deepEqual(result.data, records);
  assert.deepEqual(result.pagination, {
    total: 25,
    page: 1,
    limit: 10,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: false
  });
});

test('listAttendances rejects an explicitly empty date filter', async () => {
  await assert.rejects(
    listAttendances({ date: '' }),
    (error) =>
      error.code === 'VALIDATION_ERROR' &&
      error.status === 400 &&
      error.message === 'Invalid attendance date'
  );
});

test('listAttendances rejects invalid date formats', async () => {
  for (const date of ['2026-2-01', '2026-02-30', 'not-a-date']) {
    await assert.rejects(
      listAttendances({ date }),
      (error) =>
        error.code === 'VALIDATION_ERROR' &&
        error.status === 400 &&
        error.message === 'Invalid attendance date'
    );
  }
});

test('listAttendances preserves behavior when date is omitted', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  let query;

  models.GymMemberAttendance.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };

  const result = await listAttendances();

  assert.equal(query.where.checkInAt, undefined);
  assert.deepEqual(result, {
    data: [],
    pagination: {
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    }
  });
});

test('listAttendances treats percent signs as literal search text', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  let query;

  models.GymMemberAttendance.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };

  await listAttendances({ search: '100%' });

  const likeValues = query.include[0].where[Op.or].map(
    (condition) => condition.val
  );

  assert.deepEqual(likeValues, [
    "`member`.`member_code` LIKE '%100!%%' ESCAPE '!'",
    "`member`.`full_name` LIKE '%100!%%' ESCAPE '!'"
  ]);
});

test('listAttendances treats underscores as literal search text', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  let query;

  models.GymMemberAttendance.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };

  await listAttendances({ search: 'MEM_01' });

  const likeValues = query.include[0].where[Op.or].map(
    (condition) => condition.val
  );

  assert.deepEqual(likeValues, [
    "`member`.`member_code` LIKE '%MEM!_01%' ESCAPE '!'",
    "`member`.`full_name` LIKE '%MEM!_01%' ESCAPE '!'"
  ]);
});

test('listAttendances escapes the LIKE escape character', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  let query;

  models.GymMemberAttendance.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };

  await listAttendances({ search: 'MEM!01' });

  const likeValues = query.include[0].where[Op.or].map(
    (condition) => condition.val
  );

  assert.deepEqual(likeValues, [
    "`member`.`member_code` LIKE '%MEM!!01%' ESCAPE '!'",
    "`member`.`full_name` LIKE '%MEM!!01%' ESCAPE '!'"
  ]);
});

test('listAttendances preserves normal search terms', async (t) => {
  const originalFindAndCountAll =
    models.GymMemberAttendance.findAndCountAll;

  t.after(() => {
    models.GymMemberAttendance.findAndCountAll =
      originalFindAndCountAll;
  });

  let query;

  models.GymMemberAttendance.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };

  await listAttendances({ search: 'Aung Htet' });

  const likeValues = query.include[0].where[Op.or].map(
    (condition) => condition.val
  );

  assert.deepEqual(likeValues, [
    "`member`.`member_code` LIKE '%Aung Htet%' ESCAPE '!'",
    "`member`.`full_name` LIKE '%Aung Htet%' ESCAPE '!'"
  ]);
});

test('getAttendance returns a single attendance record', async (t) => {
  const originalFindByPk = models.GymMemberAttendance.findByPk;

  t.after(() => {
    models.GymMemberAttendance.findByPk = originalFindByPk;
  });

  models.GymMemberAttendance.findByPk = async (id) => ({
    attendanceId: Number(id),
    memberId: 1
  });

  const result = await getAttendance(10);

  assert.equal(result.attendanceId, 10);
  assert.equal(result.memberId, 1);
});
test('checkIn rejects an invalid member ID', async () => {
  await assert.rejects(
    checkIn(0, 2),
    (error) => error.code === 'VALIDATION_ERROR'
  );
});

test('checkIn rejects an invalid user ID', async () => {
  await assert.rejects(
    checkIn(1, -1),
    (error) => error.code === 'VALIDATION_ERROR'
  );
});

test('checkOut rejects an invalid member ID', async () => {
  await assert.rejects(
    checkOut(0, 2),
    (error) => error.code === 'VALIDATION_ERROR'
  );
});

test('getAttendance rejects an invalid attendance ID', async () => {
  await assert.rejects(
    getAttendance(0),
    (error) => error.code === 'VALIDATION_ERROR'
  );
});
test('checkIn rejects a member that does not exist', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalFindByPk = models.Member.findByPk;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalFindByPk;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => null;

  await assert.rejects(
    checkIn(999, 2),
    (error) => error.code === 'MEMBER_NOT_FOUND'
  );
});

test('getAttendance rejects a record that does not exist', async (t) => {
  const originalFindByPk = models.GymMemberAttendance.findByPk;

  t.after(() => {
    models.GymMemberAttendance.findByPk = originalFindByPk;
  });

  models.GymMemberAttendance.findByPk = async () => null;

  await assert.rejects(
    getAttendance(999),
    (error) => error.code === 'ATTENDANCE_NOT_FOUND'
  );
});
test('checkIn rejects a member without a valid subscription', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalMemberFindByPk = models.Member.findByPk;
  const originalSubscriptionFindOne = models.Subscription.findOne;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalMemberFindByPk;
    models.Subscription.findOne = originalSubscriptionFindOne;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.Subscription.findOne = async () => null;

  await assert.rejects(
    checkIn(1, 2),
    (error) => error.code === 'SUBSCRIPTION_INVALID'
  );
});
test('checkIn rejects a member with an expired subscription', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalMemberFindByPk = models.Member.findByPk;
  const originalSubscriptionFindOne = models.Subscription.findOne;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalMemberFindByPk;
    models.Subscription.findOne = originalSubscriptionFindOne;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.Subscription.findOne = async () => null;

  await assert.rejects(
    checkIn(1, 2),
    (error) => error.code === 'SUBSCRIPTION_INVALID'
  );
});
test('checkOut rejects a member who is not checked in', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalMemberFindByPk = models.Member.findByPk;
  const originalAttendanceFindOne = models.GymMemberAttendance.findOne;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalMemberFindByPk;
    models.GymMemberAttendance.findOne = originalAttendanceFindOne;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'active'
  });

  models.GymMemberAttendance.findOne = async () => null;

  await assert.rejects(
    checkOut(1, 2),
    (error) => error.code === 'NOT_CHECKED_IN'
  );
});
test('checkIn rejects an inactive member', async (t) => {
  const originalTransaction = models.sequelize.transaction;
  const originalMemberFindByPk = models.Member.findByPk;

  t.after(() => {
    models.sequelize.transaction = originalTransaction;
    models.Member.findByPk = originalMemberFindByPk;
  });

  models.sequelize.transaction = async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } });

  models.Member.findByPk = async () => ({
    memberId: 1,
    status: 'inactive'
  });

  await assert.rejects(
    checkIn(1, 2),
    (error) => error.code === 'MEMBER_NOT_FOUND'
  );
});