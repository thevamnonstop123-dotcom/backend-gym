'use strict';

const { assertSampleTarget, verifyConnectedDatabase, rejectRollback } = require('../sample-seed-safety');

const categories = [
  'Rent',
  'Utilities',
  'Staff salaries',
  'Equipment maintenance',
  'Cleaning supplies',
  'Marketing'
];

// [category name, expense_date, amount, description]
const expenses = [
  ['Rent', '2026-12-01', 1500000, 'Monthly gym rent'],
  ['Utilities', '2026-12-03', 245000.5, 'Electricity bill'],
  ['Equipment maintenance', '2026-12-05', 80000, 'Rowing machine seat rail repair'],
  ['Cleaning supplies', '2026-12-08', 35000, 'Floor cleaner and towels'],
  ['Marketing', '2026-11-20', 120000, 'Facebook ads for new year promotion']
];

module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;
    assertSampleTarget(sequelize);
    const userId = process.env.SAMPLE_SEED_USER_ID;
    if (!/^[1-9]\d*$/.test(userId || '') || Number(userId) > 4294967295) {
      throw new Error('Set SAMPLE_SEED_USER_ID to the explicitly chosen existing user ID.');
    }
    await sequelize.transaction(async (transaction) => {
      await verifyConnectedDatabase(sequelize, transaction);
      const [users] = await sequelize.query('SELECT `user_id` FROM `users` WHERE `user_id` = :userId FOR UPDATE', {
        replacements: { userId }, transaction
      });
      if (users.length !== 1) throw new Error('The specified sample recording user does not exist.');
      const [categoryCounts] = await sequelize.query('SELECT COUNT(*) AS total FROM `expense_categories` FOR UPDATE', { transaction });
      const [expenseCounts] = await sequelize.query('SELECT COUNT(*) AS total FROM `expenses` FOR UPDATE', { transaction });
      const categoryCount = Number(categoryCounts[0].total);
      const expenseCount = Number(expenseCounts[0].total);
      if (categoryCount > 0 && expenseCount > 0) return;
      if (categoryCount !== 0 || expenseCount !== 0) {
        throw new Error('Sample expenses require empty category and expense tables.');
      }
      await queryInterface.bulkInsert('expense_categories', categories.map((name) => ({ name, status: 'Active' })), { transaction });
      const [rows] = await sequelize.query('SELECT `category_id`, `name` FROM `expense_categories`', { transaction });
      const categoryIds = new Map(rows.map((row) => [row.name, row.category_id]));
      if (categories.some((name) => !categoryIds.has(name))) throw new Error('Sample categories could not be verified.');
      await queryInterface.bulkInsert('expenses', expenses.map(([name, expenseDate, amount, description]) => ({
        category_id: categoryIds.get(name), recorded_by: userId, expense_date: expenseDate, amount, description
      })), { transaction });
    });
  },
  down: rejectRollback
};
