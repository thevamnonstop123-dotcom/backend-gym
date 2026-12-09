'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class PendingRegistration extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  PendingRegistration.init({
    member_code: DataTypes.STRING,
    full_name: DataTypes.STRING,
    image: DataTypes.STRING,
    email: DataTypes.STRING,
    phone: DataTypes.STRING,
    plan_id: DataTypes.INTEGER,
    promotion_id: DataTypes.INTEGER,
    billing_provider: DataTypes.STRING,
    stripe_customer_id: DataTypes.STRING,
    stripe_checkout_session_id: DataTypes.STRING,
    registration_fee: DataTypes.DECIMAL,
    plan_price: DataTypes.DECIMAL,
    discount_amount: DataTypes.DECIMAL,
    total_amount: DataTypes.DECIMAL,
    currency: DataTypes.STRING,
    status: DataTypes.STRING,
    expires_at: DataTypes.DATE,
    completed_member_id: DataTypes.INTEGER,
    completed_subscription_id: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'PendingRegistration',
  });
  return PendingRegistration;
};