'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('promotions', {
      promotion_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      code: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      applicable_to: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'membership'
      },
      title: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      description: {
        type: Sequelize.JSON,
        allowNull: true
      },
      plan_benefits: {
        type: Sequelize.JSON,
        allowNull: true
      },
      benefit_type: {
        type: Sequelize.STRING(30),
        allowNull: false,
        defaultValue: 'discount_percent'
      },
      discount_percent: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true
      },
      discount_amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true
      },
      bonus_days: {
        type: Sequelize.INTEGER,
        allowNull: true
      },
      stripe_coupon_id: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      stripe_promo_code_id: {
        type: Sequelize.STRING(100),
        allowNull: true
      },
      start_date: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      end_date: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      max_uses: {
        type: Sequelize.INTEGER,
        allowNull: true
      },
      used_count: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'active'
      },
      announced: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      announced_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      history: {
        type: Sequelize.JSON,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    }, { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('promotions', ['code'], {
      name: 'promotions_code_unique',
      unique: true
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('promotions');
  }
};
