'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    const tableNames = tables.map((t) =>
      typeof t === 'string' ? t : t.tableName || Object.values(t)[0]
    );

    const targetTable = tableNames.find(
      (name) => String(name).toLowerCase() === 'pendingregistrations'
    );

    if (targetTable) {
      await queryInterface.dropTable(targetTable);
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.createTable('PendingRegistrations', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      member_code: { type: Sequelize.STRING },
      full_name: { type: Sequelize.STRING },
      image: { type: Sequelize.STRING },
      email: { type: Sequelize.STRING },
      phone: { type: Sequelize.STRING },
      plan_id: { type: Sequelize.INTEGER },
      promotion_id: { type: Sequelize.INTEGER },
      billing_provider: { type: Sequelize.STRING },
      stripe_customer_id: { type: Sequelize.STRING },
      stripe_checkout_session_id: { type: Sequelize.STRING },
      registration_fee: { type: Sequelize.DECIMAL },
      plan_price: { type: Sequelize.DECIMAL },
      discount_amount: { type: Sequelize.DECIMAL },
      total_amount: { type: Sequelize.DECIMAL },
      currency: { type: Sequelize.STRING },
      status: { type: Sequelize.STRING },
      expires_at: { type: Sequelize.DATE },
      completed_member_id: { type: Sequelize.INTEGER },
      completed_subscription_id: { type: Sequelize.INTEGER },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });
  },
};