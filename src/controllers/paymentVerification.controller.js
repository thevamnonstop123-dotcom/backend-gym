'use strict';

const verification = require('../services/paymentVerification.service');

function actorFromRequest(req) {
  return {
    userId: req.user?.userId ?? null,
    email: req.user?.email ?? null,
    name: req.user?.name ?? req.user?.email ?? null,
    role: req.user?.role?.name ?? null,
  };
}

exports.summary = async (req, res, next) => {
  try { return res.status(200).json({ data: await verification.getSummary() }); }
  catch (error) { return next(error); }
};

exports.queue = async (req, res, next) => {
  try { return res.status(200).json(await verification.getQueue(req.query)); }
  catch (error) { return next(error); }
};

exports.verify = async (req, res, next) => {
  try { return res.status(200).json({ message: 'Payment verified.', payment: await verification.changeStatus(req.params.paymentId, 'verified', req.body?.note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.reject = async (req, res, next) => {
  const note = String(req.body?.verification_note ?? req.body?.note ?? '').trim();
  if (!note) return res.status(400).json({ message: 'verification_note is required.' });
  try { return res.status(200).json({ message: 'Payment rejected for review.', payment: await verification.changeStatus(req.params.paymentId, 'rejected', note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.flag = async (req, res, next) => {
  const note = String(req.body?.verification_note ?? req.body?.note ?? '').trim();
  if (!note) return res.status(400).json({ message: 'verification_note is required.' });
  try { return res.status(200).json({ message: 'Payment flagged for review.', payment: await verification.changeStatus(req.params.paymentId, 'flagged', note, actorFromRequest(req)) }); }
  catch (error) { return next(error); }
};

exports.bulkVerify = async (req, res, next) => {
  try { return res.status(200).json(await verification.bulkVerify(req.body?.payment_ids, actorFromRequest(req))); }
  catch (error) { return next(error); }
};
