'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');

    try {
      await queryInterface.dropTable('promotions');

      await queryInterface.createTable(
        'promotions',
        {
          promotion_id: {
            type: Sequelize.INTEGER.UNSIGNED,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
          },
          code: {
            type: Sequelize.STRING(50),
            allowNull: false,
          },
          title: {
            type: Sequelize.STRING(120),
            allowNull: false,
          },
          description: {
            type: Sequelize.JSON,
            allowNull: true,
          },
          benefit_type: {
            type: Sequelize.STRING(30),
            allowNull: false,
            defaultValue: 'discount_percent',
          },
          discount_percent: {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: true,
          },
          discount_amount: {
            type: Sequelize.DECIMAL(12, 2),
            allowNull: true,
          },
          bonus_days: {
            type: Sequelize.INTEGER,
            allowNull: true,
          },
          stripe_coupon_id: {
            type: Sequelize.STRING(100),
            allowNull: true,
          },
          stripe_promo_code_id: {
            type: Sequelize.STRING(100),
            allowNull: true,
          },
          start_date: {
            type: Sequelize.DATEONLY,
            allowNull: true,
          },
          end_date: {
            type: Sequelize.DATEONLY,
            allowNull: true,
          },
          max_uses: {
            type: Sequelize.INTEGER,
            allowNull: true,
          },
          used_count: {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: false,
            defaultValue: 0,
          },
          status: {
            type: Sequelize.STRING(20),
            allowNull: false,
            defaultValue: 'active',
          },
          announced: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        {
          engine: 'InnoDB',
        }
      );

      await queryInterface.addIndex('promotions', ['code'], {
        name: 'promotions_code_unique',
        unique: true,
      });
    } finally {
      await queryInterface.sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');
    }
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');
    try {
      await queryInterface.dropTable('promotions');
    } finally {
      await queryInterface.sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');
    }
  },
};