'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('members', {
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      member_code: {
        type: Sequelize.STRING(30),
        allowNull: false,
        unique: true
      },
      full_name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      image: {
        type: Sequelize.STRING(255),
        allowNull: true
      },
      email: {
        type: Sequelize.STRING(150),
        allowNull: true,
        unique: true
      },
      phone: {
        type: Sequelize.STRING(30),
        allowNull: false
      },
      stripe_customer_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
        unique: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'blocked'),
        allowNull: false,
        defaultValue: 'active'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('members', ['status'], { name: 'idx_members_status' });
    await queryInterface.addIndex('members', ['phone'], { name: 'idx_members_phone' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('members');
  }
};