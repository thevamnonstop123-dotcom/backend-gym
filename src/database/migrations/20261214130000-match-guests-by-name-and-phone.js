'use strict';

const COMPOSITE_INDEX = 'guests_full_name_phone_unique';

module.exports = {
  async up(queryInterface) {
    const indexes = await queryInterface.showIndex('guests');
    for (const index of indexes) {
      const fields = (index.fields || []).map((field) => field.attribute || field.name);
      if (index.unique && fields.length === 1 && fields[0] === 'phone') {
        await queryInterface.removeIndex('guests', index.name);
      }
    }

    const refreshed = await queryInterface.showIndex('guests');
    if (!refreshed.some((index) => index.name === COMPOSITE_INDEX)) {
      await queryInterface.addIndex('guests', ['full_name', 'phone'], {
        unique: true,
        name: COMPOSITE_INDEX,
      });
    }
  },

  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('guests');
    if (indexes.some((index) => index.name === COMPOSITE_INDEX)) {
      await queryInterface.removeIndex('guests', COMPOSITE_INDEX);
    }
    if (!indexes.some((index) => index.unique && (index.fields || []).length === 1 && (index.fields[0].attribute || index.fields[0].name) === 'phone')) {
      await queryInterface.addIndex('guests', ['phone'], {
        unique: true,
        name: 'guests_phone_unique',
      });
    }
  },
};
