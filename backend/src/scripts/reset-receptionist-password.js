
'use strict';

const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');

const models = require('../models');
const ROLES = require('../constants/rbac/roles');
const { hashPassword, validatePassword } = require('../utils/password');

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Development environment only.');
  }

  const rl = readline.createInterface({ input: stdin, output: stdout });

  try {
    const email = (await rl.question('Receptionist email: '))
      .trim()
      .toLowerCase();

    const password = await rl.question('New password (input visible): ');
    const confirmation = await rl.question('Confirm password: ');

    validatePassword(password);

    if (password !== confirmation) {
      throw new Error('Passwords do not match.');
    }

    const passwordHash = await hashPassword(password);

    await models.sequelize.transaction(async (transaction) => {
      const role = await models.Role.findOne({
        where: { name: ROLES.RECEPTIONIST },
        transaction
      });

      if (!role) throw new Error('Receptionist role not found.');

      const user = await models.User.findOne({
        where: { email, roleId: role.roleId },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!user) throw new Error('Receptionist account not found.');

      await user.update({
        passwordHash,
        authVersion: user.authVersion + 1
      }, { transaction });

      await models.AuthSession.update(
        { revokedAt: new Date() },
        {
          where: { userId: user.userId, revokedAt: null },
          transaction
        }
      );
    });

    console.log('Receptionist password reset successfully.');
  } finally {
    rl.close();
    await models.sequelize.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
