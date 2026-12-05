'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  CONFIRMATION,
  RevocationPreflightError,
  RevocationRollbackError,
  RevocationUncertainCommitError,
  RevocationVerificationError,
  checkConfirmation,
  formatSummary,
  getRevocationTarget,
  parseArguments,
  readConfirmation,
  revokeAllSessions,
  validateConnection
} = require('../../src/scripts/revoke-all-sessions');

const PREVIOUS_REVOCATION = new Date('2020-01-01T00:00:00.000Z');

function createUser(userId, authVersion) {
  return {
    userId,
    authVersion,
    email: `user${userId}@example.test`,
    passwordHash: `password-hash-${userId}`,
    status: 'Active',
    updates: [],
    async update(values, options) {
      this.updates.push({ values, options });
      this.authVersion = values.authVersion;
    }
  };
}

function createSession(sessionId, userId, revokedAt = null) {
  return { sessionId, userId, tokenHash: `token-hash-${sessionId}`, revokedAt };
}

function createFixture({ users = [], sessions = [], roles = 2, staff = 1, failure = {} } = {}) {
  const calls = [];
  let transactionCount = 0;
  let rolledBack = false;
  let committed = false;
  const state = { users, sessions: sessions.map((session) => ({ ...session })), roles, staff };

  for (const user of state.users) {
    const originalUpdate = user.update.bind(user);
    user.update = async (values, options) => {
      calls.push(['userUpdate', { userId: user.userId, values, options }]);
      await originalUpdate(values, options);
    };
  }

  function snapshot() {
    return {
      users: state.users.map((user) => ({
        authVersion: user.authVersion,
        passwordHash: user.passwordHash,
        status: user.status
      })),
      sessions: state.sessions.map((session) => ({ ...session }))
    };
  }

  function restore(saved) {
    saved.users.forEach((user, index) => {
      state.users[index].authVersion = user.authVersion;
      state.users[index].passwordHash = user.passwordHash;
      state.users[index].status = user.status;
      state.users[index].updates.length = 0;
    });
    state.sessions.length = 0;
    saved.sessions.forEach((session) => state.sessions.push({ ...session }));
  }

  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const sequelize = {
    config: {
      database: 'otm_gym_dev',
      host: '127.0.0.1',
      port: 3306,
      dialect: 'mysql',
      username: 'local_user'
    },
    async query() {
      return { database_name: 'otm_gym_dev' };
    },
    async transaction(callback) {
      transactionCount += 1;
      const saved = snapshot();
      let result;
      try {
        result = await callback(transaction);
      } catch (error) {
        rolledBack = true;
        if (!failure.skipRollbackRestore) {
          restore(saved);
        }
        throw error;
      }
      if (failure.commitError) {
        throw failure.commitError;
      }
      committed = true;
      return result;
    },
    async close() {}
  };

  const models = {
    sequelize,
    Role: {
      async count(options) {
        calls.push(['roleCount', options]);
        return state.roles;
      },
      async findAll() {
        calls.push(['roleFindAll']);
        return [];
      }
    },
    Staff: {
      async count(options) {
        calls.push(['staffCount', options]);
        return state.staff;
      },
      async findAll() {
        calls.push(['staffFindAll']);
        return [];
      }
    },
    User: {
      async count(options) {
        calls.push(['userCount', options]);
        return state.users.length;
      },
      async findAll(options) {
        calls.push(['userFindAll', options]);
        return state.users;
      }
    },
    AuthSession: {
      async count(options) {
        calls.push(['sessionCount', options]);
        if (
          failure.verificationUnrevoked &&
          committed &&
          !options.transaction &&
          options.where?.revokedAt === null
        ) {
          return failure.verificationUnrevoked;
        }
        return options?.where?.revokedAt === null
          ? state.sessions.filter((session) => session.revokedAt === null).length
          : state.sessions.length;
      },
      async update(values, options) {
        calls.push(['sessionUpdate', { values, options }]);
        if (failure.sessionUpdate) {
          throw failure.sessionUpdate;
        }
        let affected = 0;
        for (const session of state.sessions) {
          if (session.revokedAt === null) {
            session.revokedAt = values.revokedAt;
            affected += 1;
          }
        }
        return [affected];
      }
    }
  };

  return {
    models,
    calls,
    state,
    get transactionCount() { return transactionCount; },
    get rolledBack() { return rolledBack; },
    get committed() { return committed; }
  };
}

function localConfig(overrides = {}) {
  return {
    environment: 'development',
    host: '127.0.0.1',
    port: 3306,
    database: 'otm_gym_dev',
    username: 'local_user',
    ...overrides
  };
}

function fakeEnv(overrides = {}) {
  return {
    nodeEnv: 'development',
    getDatabaseConfig(environment) {
      return environment === 'test' ? { database: 'otm_gym_dev_test' } : {};
    },
    ...overrides
  };
}

test('global revocation increments every auth version, revokes unrevoked sessions, and reports counts', async () => {
  const first = createUser(1, 0);
  const second = createUser(5, 7);
  const fixture = createFixture({
    users: [first, second],
    sessions: [
      createSession(10, 1),
      createSession(11, 5),
      createSession(12, 5, PREVIOUS_REVOCATION)
    ],
    roles: 4,
    staff: 2
  });

  const summary = await revokeAllSessions(fixture.models);

  assert.equal(summary.dryRun, false);
  assert.equal(summary.verified, true);
  assert.deepEqual([summary.usersBefore, summary.usersAfter], [2, 2]);
  assert.deepEqual([summary.rolesBefore, summary.rolesAfter], [4, 4]);
  assert.deepEqual([summary.staffBefore, summary.staffAfter], [2, 2]);
  assert.deepEqual([summary.sessionsBefore, summary.sessionsAfter], [3, 3]);
  assert.deepEqual([summary.unrevokedSessionsBefore, summary.unrevokedSessionsAfter], [2, 0]);
  assert.equal(summary.sessionsRevoked, 2);
  assert.equal(summary.authVersionsUpdated, 2);

  assert.equal(first.authVersion, 1);
  assert.equal(second.authVersion, 8);
  assert.equal(first.passwordHash, 'password-hash-1');
  assert.equal(first.status, 'Active');
  assert.equal(fixture.state.sessions.find((session) => session.sessionId === 12).revokedAt, PREVIOUS_REVOCATION);
  assert.equal(fixture.state.sessions.filter((session) => session.revokedAt !== null).length, 3);
});

test('mutation uses exactly one managed transaction with User then AuthSession phase order', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0), createUser(5, 7)],
    sessions: [createSession(10, 1)]
  });

  await revokeAllSessions(fixture.models);

  assert.equal(fixture.transactionCount, 1);
  const names = fixture.calls.map(([name]) => name);
  const lockedUserIndex = names.indexOf('userFindAll');
  const sessionUpdateIndex = names.indexOf('sessionUpdate');
  assert.ok(lockedUserIndex >= 0 && sessionUpdateIndex > lockedUserIndex);
  assert.equal(names.includes('roleFindAll'), false);
  assert.equal(names.includes('staffFindAll'), false);

  const [, lockedUsersOptions] = fixture.calls[lockedUserIndex];
  assert.deepEqual(lockedUsersOptions.attributes, ['userId', 'authVersion']);
  assert.equal(lockedUsersOptions.lock, 'UPDATE');
  assert.deepEqual(lockedUsersOptions.order, [['userId', 'ASC']]);
  assert.ok(lockedUsersOptions.transaction);

  const countCalls = fixture.calls.filter(([name]) => name.endsWith('Count'));
  assert.equal(countCalls.length, 10);
  for (const [name, options] of countCalls.slice(0, 5)) {
    assert.equal(options.lock, undefined, `${name} must not take a row lock`);
    assert.ok(options.transaction, `${name} must use the managed transaction`);
  }
  for (const [name, options] of countCalls.slice(5)) {
    assert.equal(options.lock, undefined, `${name} must not take a row lock`);
    assert.equal(options.transaction, undefined, `${name} is a post-commit read`);
  }

  const sessionUpdate = fixture.calls.find(([name]) => name === 'sessionUpdate')[1];
  assert.deepEqual(sessionUpdate.options.where, { revokedAt: null });
  assert.ok(sessionUpdate.options.transaction);
  assert.ok(sessionUpdate.values.revokedAt instanceof Date);
});

test('each user auth version is incremented exactly once', async () => {
  const first = createUser(1, 0);
  const second = createUser(5, 7);
  const fixture = createFixture({ users: [first, second] });

  await revokeAllSessions(fixture.models);

  assert.equal(first.updates.length, 1);
  assert.equal(second.updates.length, 1);
  assert.deepEqual(first.updates[0].values, { authVersion: 1 });
  assert.deepEqual(second.updates[0].values, { authVersion: 8 });
  assert.equal(
    fixture.calls.filter(([name]) => name === 'userUpdate').length,
    2
  );
});

test('already revoked sessions keep their original revocation timestamp', async () => {
  const session = createSession(99, 1, PREVIOUS_REVOCATION);
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [session, createSession(100, 1)]
  });

  await revokeAllSessions(fixture.models);

  assert.equal(session.revokedAt, PREVIOUS_REVOCATION);
  assert.notEqual(fixture.state.sessions.find((entry) => entry.sessionId === 100).revokedAt, null);
});

test('empty database is handled safely', async () => {
  const fixture = createFixture({ users: [], sessions: [], roles: 0, staff: 0 });

  const summary = await revokeAllSessions(fixture.models);

  assert.equal(summary.usersBefore, 0);
  assert.equal(summary.usersAfter, 0);
  assert.equal(summary.sessionsBefore, 0);
  assert.equal(summary.sessionsAfter, 0);
  assert.equal(summary.unrevokedSessionsBefore, 0);
  assert.equal(summary.unrevokedSessionsAfter, 0);
  assert.equal(summary.sessionsRevoked, 0);
  assert.equal(summary.authVersionsUpdated, 0);
  assert.equal(summary.verified, true);
  assert.equal(fixture.transactionCount, 1);
  assert.equal(fixture.calls.some(([name]) => name === 'userUpdate'), false);
});

test('transaction failure is reported as a confirmed rollback and leaves no applied changes', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [createSession(10, 1)],
    failure: { sessionUpdate: new Error('database failure') }
  });

  await assert.rejects(
    () => revokeAllSessions(fixture.models),
    (error) => error instanceof RevocationRollbackError &&
      error.code === 'REVOCATION_TRANSACTION_ROLLED_BACK'
  );

  assert.equal(fixture.rolledBack, true);
  assert.equal(fixture.committed, false);
  assert.equal(fixture.state.users[0].authVersion, 0);
  assert.equal(fixture.state.sessions[0].revokedAt, null);
});

test('a callback failure with unconfirmed rollback is reported as uncertain', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [createSession(10, 1)],
    failure: { sessionUpdate: new Error('database failure'), skipRollbackRestore: true }
  });

  await assert.rejects(
    () => revokeAllSessions(fixture.models),
    (error) => error instanceof RevocationUncertainCommitError &&
      error.code === 'REVOCATION_COMMIT_OUTCOME_UNCERTAIN'
  );
});

test('commit failure is reported as an uncertain outcome without claiming no changes', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [createSession(10, 1)],
    failure: { commitError: new Error('commit failed') }
  });

  let caught;
  await assert.rejects(
    () => revokeAllSessions(fixture.models),
    (error) => {
      caught = error;
      return error instanceof RevocationUncertainCommitError &&
        error.code === 'REVOCATION_COMMIT_OUTCOME_UNCERTAIN';
    }
  );

  assert.equal(fixture.committed, false);
  assert.match(caught.message, /uncertain/);
  assert.equal(caught.message.includes('no changes were applied'), false);
});

test('failed post-commit verification is reported separately from a rollback', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [createSession(10, 1)],
    failure: { verificationUnrevoked: 1 }
  });

  await assert.rejects(
    () => revokeAllSessions(fixture.models),
    (error) => error instanceof RevocationVerificationError &&
      error.code === 'REVOCATION_VERIFICATION_FAILED'
  );

  assert.equal(fixture.committed, true);
  assert.equal(fixture.rolledBack, false);
});

test('unsafe environment, non-loopback host, wrong database name, and test database are rejected', () => {
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv({ nodeEnv: 'production' }),
      getLocalConfig: () => localConfig()
    }),
    RevocationPreflightError
  );
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv(),
      getLocalConfig: () => { throw new Error('guard failure'); }
    }),
    RevocationPreflightError
  );
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv(),
      getLocalConfig: () => localConfig({ host: '10.0.0.5' })
    }),
    RevocationPreflightError
  );
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv(),
      getLocalConfig: () => localConfig({ database: 'otm_gym_prod' })
    }),
    RevocationPreflightError
  );
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv({
        getDatabaseConfig: (environment) => environment === 'test'
          ? { database: 'otm_gym_dev' }
          : {}
      }),
      getLocalConfig: () => localConfig()
    }),
    RevocationPreflightError
  );
  assert.throws(
    () => getRevocationTarget({
      env: fakeEnv({
        getDatabaseConfig: () => { throw new Error('invalid test config'); }
      }),
      getLocalConfig: () => localConfig()
    }),
    RevocationPreflightError
  );

  const target = getRevocationTarget({ env: fakeEnv(), getLocalConfig: () => localConfig() });
  assert.equal(target.database, 'otm_gym_dev');
  assert.equal('password' in target, false);
});

test('effective connection configuration and connected database are validated before operations', async () => {
  const target = getRevocationTarget({ env: fakeEnv(), getLocalConfig: () => localConfig() });
  const sequelize = {
    config: { database: 'otm_gym_dev', host: '127.0.0.1', port: 3306, dialect: 'mysql', username: 'local_user' },
    async query() { return { database_name: 'otm_gym_dev' }; }
  };

  await validateConnection(sequelize, target);

  await assert.rejects(
    () => validateConnection({ ...sequelize, config: { ...sequelize.config, host: '10.0.0.5' } }, target),
    RevocationPreflightError
  );
  await assert.rejects(
    () => validateConnection({ ...sequelize, query: async () => ({ database_name: 'otm_gym_prod' }) }, target),
    RevocationPreflightError
  );
  await assert.rejects(
    () => validateConnection({ ...sequelize, config: { database: 'otm_gym_dev' } }, target),
    RevocationPreflightError
  );

  await validateConnection({
    ...sequelize,
    config: { ...sequelize.config, dialect: undefined },
    getDialect: () => 'mysql'
  }, target);
  await assert.rejects(
    () => validateConnection({
      ...sequelize,
      config: { ...sequelize.config, dialect: undefined },
      getDialect: () => 'postgres'
    }, target),
    RevocationPreflightError
  );
});

test('mutations require the exact typed confirmation', async () => {
  assert.equal(CONFIRMATION, 'REVOKE ALL SESSIONS');
  assert.doesNotThrow(() => checkConfirmation(CONFIRMATION));
  assert.throws(() => checkConfirmation('revoke all sessions'), RevocationPreflightError);
  assert.throws(() => checkConfirmation(`${CONFIRMATION} `), RevocationPreflightError);
  await assert.rejects(
    () => readConfirmation({
      createInterface: () => ({ question: async () => 'WRONG', close() {} })
    }),
    RevocationPreflightError
  );
});

test('command-line arguments are restricted to no arguments or exactly --dry-run', () => {
  assert.deepEqual(parseArguments([]), { dryRun: false });
  assert.deepEqual(parseArguments(['--dry-run']), { dryRun: true });
  assert.throws(() => parseArguments(['--force']), RevocationPreflightError);
  assert.throws(() => parseArguments(['--dry-run', 'extra']), RevocationPreflightError);
  assert.throws(() => parseArguments(['--dry-run=true']), RevocationPreflightError);
});

test('dry run performs only read-only count queries', async () => {
  const fixture = createFixture({
    users: [createUser(1, 0)],
    sessions: [createSession(10, 1), createSession(11, 1, PREVIOUS_REVOCATION)]
  });

  const summary = await revokeAllSessions(fixture.models, { dryRun: true });

  assert.deepEqual(
    fixture.calls.map(([name]) => name),
    ['userCount', 'roleCount', 'staffCount', 'sessionCount', 'sessionCount']
  );
  assert.equal(fixture.transactionCount, 0);
  assert.equal(fixture.state.users[0].authVersion, 0);
  assert.equal(fixture.state.sessions[0].revokedAt, null);
  assert.equal(summary.dryRun, true);
  assert.equal(summary.unrevokedSessionsBefore, 1);
  assert.equal(summary.sessionsRevoked, 0);
  assert.equal(summary.authVersionsUpdated, 0);
  assert.equal(summary.verified, null);
  for (const [, options] of fixture.calls) {
    assert.equal(options.transaction, undefined);
    assert.equal(options.lock, undefined);
  }
});

test('preflight failures are distinguished from transaction outcomes', async () => {
  await assert.rejects(() => revokeAllSessions(null), RevocationPreflightError);
  const fixture = createFixture();
  await assert.rejects(
    () => revokeAllSessions(fixture.models, { dryRun: 'yes' }),
    RevocationPreflightError
  );
  assert.equal(fixture.transactionCount, 0);
});

test('reported output contains only safe target metadata and aggregate counts', () => {
  const output = formatSummary({
    target: {
      environment: 'development',
      host: '127.0.0.1',
      port: 3306,
      database: 'otm_gym_dev',
      username: 'local_user',
      password: 'DO-NOT-PRINT-PASSWORD',
      jwtSecret: 'DO-NOT-PRINT-JWT-SECRET',
      tokenHash: 'DO-NOT-PRINT-TOKEN-HASH'
    },
    dryRun: false,
    usersBefore: 2,
    usersAfter: 2,
    rolesBefore: 4,
    rolesAfter: 4,
    staffBefore: 1,
    staffAfter: 1,
    sessionsBefore: 3,
    sessionsAfter: 3,
    unrevokedSessionsBefore: 2,
    unrevokedSessionsAfter: 0,
    sessionsRevoked: 2,
    authVersionsUpdated: 2,
    verified: true,
    unexpectedSecret: 'DO-NOT-PRINT-EXTRA'
  });

  assert.ok(output.includes('database=otm_gym_dev'));
  assert.ok(output.includes('Unrevoked sessions before: 2; after: 0'));
  assert.ok(output.includes('Sessions revoked: 2'));
  assert.ok(output.includes('Verification: passed'));
  assert.equal(output.includes('DO-NOT-PRINT-PASSWORD'), false);
  assert.equal(output.includes('DO-NOT-PRINT-JWT-SECRET'), false);
  assert.equal(output.includes('DO-NOT-PRINT-TOKEN-HASH'), false);
  assert.equal(output.includes('DO-NOT-PRINT-EXTRA'), false);
  assert.equal(output.includes('password='), false);
  assert.equal(output.includes('token='), false);

  const dryRunOutput = formatSummary({
    target: localConfig(),
    dryRun: true,
    usersBefore: 1,
    usersAfter: 1,
    rolesBefore: 4,
    rolesAfter: 4,
    staffBefore: 0,
    staffAfter: 0,
    sessionsBefore: 2,
    sessionsAfter: 2,
    unrevokedSessionsBefore: 1,
    unrevokedSessionsAfter: 1,
    sessionsRevoked: 0,
    authVersionsUpdated: 0,
    verified: null
  });
  assert.ok(dryRunOutput.includes('Mode: dry run (read-only)'));
  assert.ok(dryRunOutput.includes('No changes were applied.'));
});
