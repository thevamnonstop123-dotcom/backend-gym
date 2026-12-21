'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('payments');
    if (!columns.item_name_snapshot) {
      throw new Error('payments.item_name_snapshot does not exist.');
    }

    await queryInterface.changeColumn('payments', 'item_name_snapshot', {
      type: Sequelize.STRING(150),
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface, Sequelize) {
    const oversizedRows = await queryInterface.sequelize.query(
      'SELECT 1 FROM payments WHERE CHAR_LENGTH(item_name_snapshot) > 120 LIMIT 1',
      { type: Sequelize.QueryTypes.SELECT }
    );
    if (oversizedRows.length > 0) {
      throw new Error(
        'Cannot narrow payments.item_name_snapshot while values exceed 120 characters.'
      );
    }

    await queryInterface.changeColumn('payments', 'item_name_snapshot', {
      type: Sequelize.STRING(120),
      allowNull: true,
      defaultValue: null,
    });
  },
};
