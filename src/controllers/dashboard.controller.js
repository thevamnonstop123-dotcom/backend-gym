"use strict";
const service = require("../services/dashboard.service");
async function get(req, res, next) {
  try {
    res.json({ data: await service.getDashboard(req.user) });
  } catch (error) {
    next(error);
  }
}
module.exports = { get };
