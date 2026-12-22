'use strict';

async function nextSequenceNumber(Model, pkField, tx) {
  const maxId = (await Model.max(pkField, { transaction: tx })) || 0;
  return Number(maxId) + 1;
}

async function nextSharedSequenceNumber({ Member, Subscription, Payment }, tx) {
  const [memberId, subscriptionId, paymentId] = await Promise.all([
    Member.max('member_id', { transaction: tx }),
    Subscription.max('subscription_id', { transaction: tx }),
    Payment.max('payment_id', { transaction: tx }),
  ]);
  return Math.max(Number(memberId) || 0, Number(subscriptionId) || 0, Number(paymentId) || 0) + 1;
}

function formatCode(prefix, seq, date = new Date()) {
  const year = date.getFullYear();
  const padded = String(Math.max(1, Number(seq) || 1)).padStart(4, '0');
  return `${prefix}-${year}-${padded}`;
}

async function generateMemberCode(Member, tx) {
  const seq = await nextSequenceNumber(Member, 'member_id', tx);
  return formatCode('MEM', seq);
}

function extractSeqFromCode(codeVal) {
  if (!codeVal) return 0;
  const match = String(codeVal).trim().match(/(\d+)$/);
  if (!match) return 0;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

async function generateSubscriptionCode(Subscription, tx) {
  const [maxPk, latestRow] = await Promise.all([
    Subscription.max('subscription_id', { transaction: tx }),
    Subscription.findOne({
      attributes: ['subscription_code'],
      order: [['subscription_id', 'DESC']],
      transaction: tx,
    }),
  ]);
  const codeSeq = extractSeqFromCode(latestRow?.subscription_code);
  const seq = Math.max(Number(maxPk) || 0, codeSeq) + 1;
  return formatCode('SUB', seq);
}

async function generateReceiptNo(Payment, prefix = 'RCP', tx) {
  const seq = await nextSequenceNumber(Payment, 'payment_id', tx);
  return formatCode(prefix, seq);
}

function generateCode(prefix, sequence) {
  return formatCode(prefix, sequence);
}

module.exports = {
  formatCode,
  generateCode,
  nextSharedSequenceNumber,
  generateMemberCode,
  generateSubscriptionCode,
  generateReceiptNo,
};
