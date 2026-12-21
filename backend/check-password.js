const { User, sequelize } = require('./src/models');
const { verifyPassword } = require('./src/utils/password');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question('Enter admin password: ', async (password) => {
  try {
    const user = await User.scope('withPasswordHash').findOne({
      where: { email: 'adminadmin@gmail.com' }
    });

    if (!user) {
      console.log('User not found');
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    console.log('Password matches:', valid);
  } catch (error) {
    console.log('Error:', error.message);
  } finally {
    rl.close();
    await sequelize.close();
  }
});
