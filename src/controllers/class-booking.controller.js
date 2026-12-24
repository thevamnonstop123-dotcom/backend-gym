'use strict';

const service = require('../services/class-booking.service');

async function create(req, res, next) {
  try {
    const booking = await service.createBooking(
      req.body,
      req.user.userId
    );

    res.status(201).json({
      success: true,
      data: booking
    });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const bookings = await service.listBookings(req.user);

    res.json({
      success: true,
      data: bookings
    });
  } catch (err) {
    next(err);
  }
}

async function detail(req, res, next) {
  try {
    const booking = await service.getBooking(req.params.id, req.user);

    res.json({
      success: true,
      data: booking
    });
  } catch (err) {
    next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const booking = await service.cancelBooking(
      req.params.id,
      req.user.userId
    );

    res.json({
      success: true,
      data: booking
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  create,
  list,
  detail,
  cancel
};
