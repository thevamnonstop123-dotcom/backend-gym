'use strict';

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

    const [existing] = await sequelize.query('SELECT COUNT(*) AS total FROM `expense_categories`');
    if (Number(existing[0].total) === 0) {
      await queryInterface.bulkInsert(
        'expense_categories',
        categories.map((name) => ({ name, status: 'Active' }))
      );
    }

    // Sample expenses need a user to record them, so they are skipped on an empty database.
    const [[{ total: expenseTotal }]] = await sequelize.query('SELECT COUNT(*) AS total FROM `expenses`');
    const [users] = await sequelize.query('SELECT `user_id` FROM `users` ORDER BY `user_id` ASC LIMIT 1');
    if (Number(expenseTotal) > 0 || users.length === 0) {
      return;
    }

    const [rows] = await sequelize.query('SELECT `category_id`, `name` FROM `expense_categories`');
    const categoryIds = new Map(rows.map((row) => [row.name, row.category_id]));
    await queryInterface.bulkInsert(
      'expenses',
      expenses
        .filter(([name]) => categoryIds.has(name))
        .map(([name, expenseDate, amount, description]) => ({
          category_id: categoryIds.get(name),
          recorded_by: users[0].user_id,
          expense_date: expenseDate,
          amount,
          description
        }))
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('expenses', { description: expenses.map(([, , , description]) => description) });
    await queryInterface.bulkDelete('expense_categories', { name: categories });
  }
};