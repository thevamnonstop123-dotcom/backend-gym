'use strict';

const { assertSampleTarget, verifyConnectedDatabase, rejectRollback } = require('../sample-seed-safety');

const sampleEquipment = [
  ['Treadmill', 6, 'Good', '2026-11-01', '2027-02-01', 'Cardio zone, left row.'],
  ['Dumbbell Rack (5-50 lb)', 2, 'Good', '2026-10-15', '2027-01-15', null],
  ['Rowing Machine', 3, 'NeedsRepair', '2026-09-20', '2026-12-20', 'One unit has a loose seat rail.'],
  ['Cable Crossover Station', 1, 'OutOfService', '2026-08-30', '2027-01-10', 'Waiting for replacement cable.'],
  ['Stationary Bike', 8, 'Good', '2026-11-10', '2027-02-10', null],
  ['Leg Press Machine', 1, 'Good', null, null, null]
];

module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;
    assertSampleTarget(sequelize);
    await sequelize.transaction(async (transaction) => {
      await verifyConnectedDatabase(sequelize, transaction);
      const [rows] = await sequelize.query('SELECT COUNT(*) AS total FROM `equipment` FOR UPDATE', { transaction });
      if (Number(rows[0].total) > 0) return;
      await queryInterface.bulkInsert('equipment', sampleEquipment.map(([name, quantity, conditionStatus, last, next, notes]) => ({
        name, quantity, condition_status: conditionStatus, last_maintenance_on: last, next_maintenance_on: next, notes
      })), { transaction });
    });
  },
  down: rejectRollback
};
