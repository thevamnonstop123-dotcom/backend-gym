'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { Payment, PaymentVerificationLog, sequelize } = db;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function actorFields(actor = {}) {
  return {
    actor_user_id: actor.user_id ?? actor.userId ?? null,
    actor_name: actor.name ?? actor.full_name ?? actor.fullName ?? actor.email ?? null,
    actor_role: typeof actor.role === 'string' ? actor.role : actor.role?.name ?? null,
  };
}

async function getQueue(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  const where = {};
  const status = String(query.verification_status || query.status || 'pending,flagged').split(',').map((v) => v.trim()).filter(Boolean);
  if (status.length) where.verification_status = status.length === 1 ? status[0] : { [Op.in]: status };
  if (query.payment_type) where.payment_type = query.payment_type;
  if (query.payment_method) where.payment_method = query.payment_method;
  if (String(query.include_settlements).toLowerCase() === 'false') where.settled_from_payment_id = null;
  const from = query.date_from && new Date(`${query.date_from}T00:00:00.000Z`);
  const to = query.date_to && new Date(`${query.date_to}T23:59:59.999Z`);
  if (from || to) where.created_at = { ...(from ? { [Op.gte]: from } : {}), ...(to ? { [Op.lte]: to } : {}) };
  if (query.q) {
    const term = `%${String(query.q).trim()}%`;
    where[Op.or] = [
      { receipt_no: { [Op.like]: term } }, { reference_id: { [Op.like]: term } },
      { item_name_snapshot: { [Op.like]: term } }, { created_by_name: { [Op.like]: term } },
      { verification_note: { [Op.like]: term } },
    ];
  }
  const result = await Payment.findAndCountAll({ where, order: [['created_at', 'DESC'], ['payment_id', 'DESC']], limit, offset: (page - 1) * limit });
  return { data: result.rows, total: result.count, page, limit, total_pages: Math.ceil(result.count / limit) };
}

async function getSummary() {
  const statuses = ['pending', 'flagged', 'rejected', 'verified'];
  const counts = await Promise.all(statuses.map((verification_status) => Payment.count({ where: { verification_status } })));
  const pendingRows = await Payment.findAll({ attributes: ['amount', 'remaining_amount'], where: { verification_status: { [Op.in]: ['pending', 'flagged'] } }, raw: true });
  const pendingAmount = pendingRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return { ...Object.fromEntries(statuses.map((status, i) => [status, counts[i]])), pending_amount: pendingAmount };
}

async function changeStatus(identifier, nextStatus, note, actor, action = nextStatus) {
  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({ where: { [Op.or]: [
      { payment_id: /^\d+$/.test(String(identifier)) ? Number(identifier) : -1 },
      { receipt_no: String(identifier) },
    ] }, transaction: tx, lock: tx.LOCK.UPDATE });
    if (!payment) throw httpError('Payment record not found.', 404);
    if (payment.verification_status === 'verified') throw httpError('Verified payment cannot be changed.', 409);
    if (payment.verification_status === nextStatus) throw httpError(`Payment is already ${nextStatus}.`, 409);
    const previousStatus = payment.verification_status;
    const now = new Date();
    const update = { verification_status: nextStatus, verification_note: note || null, updated_at: now };
    if (nextStatus === 'verified') Object.assign(update, { verified_by_user_id: actor?.userId ?? actor?.user_id ?? null, verified_by_name: actor?.name ?? actor?.email ?? null, verified_at: now, rejected_by_user_id: null, rejected_at: null });
    if (nextStatus === 'rejected') Object.assign(update, { rejected_by_user_id: actor?.userId ?? actor?.user_id ?? null, rejected_at: now });
    await payment.update(update, { transaction: tx });
    await PaymentVerificationLog.create({
      payment_id: payment.payment_id,
      action,
      from_status: previousStatus,
      to_status: nextStatus,
      note: note || null,
      ...actorFields(actor),
    }, { transaction: tx });
    await tx.commit();
    return payment;
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}

async function bulkVerify(identifiers, actor) {
  if (!Array.isArray(identifiers) || identifiers.length < 1 || identifiers.length > 100) throw httpError('payment_ids must contain 1 to 100 identifiers.', 400);
  const tx = await sequelize.transaction();
  const results = [];
  try {
    for (const identifier of [...new Set(identifiers.map(String))]) {
      const payment = await Payment.findOne({ where: { [Op.or]: [
        { payment_id: /^\d+$/.test(identifier) ? Number(identifier) : -1 },
        { receipt_no: identifier },
      ] }, transaction: tx, lock: tx.LOCK.UPDATE });
      if (!payment) {
        results.push({ identifier, status: 'not_found' });
        continue;
      }
      if (payment.verification_status === 'verified') {
        results.push({ identifier, status: 'skipped_conflict', message: 'Payment is already verified.' });
        continue;
      }
      const previousStatus = payment.verification_status;
      const now = new Date();
      await payment.update({
        verification_status: 'verified',
        verification_note: null,
        verified_by_user_id: actor?.userId ?? actor?.user_id ?? null,
        verified_by_name: actor?.name ?? actor?.email ?? null,
        verified_at: now,
        rejected_by_user_id: null,
        rejected_at: null,
        updated_at: now,
      }, { transaction: tx });
      await PaymentVerificationLog.create({
        payment_id: payment.payment_id,
        action: 'bulk_verify',
        from_status: previousStatus,
        to_status: 'verified',
        ...actorFields(actor),
      }, { transaction: tx });
      results.push({ identifier, status: 'verified', payment });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
  return { results, total: results.length };
}

module.exports = { getQueue, getSummary, changeStatus, bulkVerify };
