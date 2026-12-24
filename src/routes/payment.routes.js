'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const paymentController = require('../controllers/payment.controller');

function authorizePaymentWorkflow(req, res, next) {
  const input = req.body || {};
  const registration = String(input.payment_type || '').toLowerCase() === 'registration' ||
    (input.full_name && input.phone && input.plan_id);
  const switching = input.member_id && (input.new_plan_id || input.plan_change === true ||
    input.plan_switch === true || input.switch_from_subscription_id ||
    input.action === 'plan_change' || input.action === 'plan_switch');
  if (registration || switching) return authorize(...P.SUBSCRIPTION_CREATE)(req, res, next);
  return next();
}

// List payments (?payment_type=&status=&q=)
router.get('/', authorize(...P.PAYMENT_READ), paymentController.listPayments);

// Record a payment or complete a registration/payment workflow.
router.post('/', authorize(...P.PAYMENT_CREATE), authorizePaymentWorkflow, paymentController.createPayment);

// Daily pass checkout
router.post('/daily-pass/checkout', authorize(...P.PAYMENT_CREATE), paymentController.checkoutDailyPass);

// Record a printed receipt by identifier in the URL or body.
router.post('/print-receipt', authorize(...P.PAYMENT_CREATE), paymentController.markReceiptPrinted);
router.patch('/:identifier/print-receipt', authorize(...P.PAYMENT_CREATE), paymentController.markReceiptPrinted);

// Settle balance via body ({ payment_id, settle_amount, ... })
router.post('/settle', authorize(...P.PAYMENT_CREATE), authorize(...P.SUBSCRIPTION_CREATE), paymentController.settlePaymentByBody);

// Settle by payment_id, PAY-{payment_id}, or receipt_no
router.post('/:paymentId/settle', authorize(...P.PAYMENT_CREATE), authorize(...P.SUBSCRIPTION_CREATE), paymentController.settlePartialPayment);

// Mark receipt printed (payment_id or receipt_no)
router.post('/:identifier/print-receipt', authorize(...P.PAYMENT_CREATE), paymentController.markReceiptPrinted);

module.exports = router;
