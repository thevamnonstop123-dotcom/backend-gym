'use strict';

const { createUserAccount, listUnlinkedUsers } = require('../services/user.service');

function createCreateUserHandler(userService) {
  return async function createUser(req, res, next) {
    try {
      const user = await userService(req.validated.body);
      res.status(201).json({ data: { user } });
    } catch (error) {
      next(error);
    }
  };
}

const createUser = createCreateUserHandler(createUserAccount);

async function listUnlinked(req, res, next) {
  try {
    const data = await listUnlinkedUsers(req.validated.query);
    res.status(200).json({ data });
  } catch (error) {
    next(error);
  }
}

module.exports = { createCreateUserHandler, createUser, listUnlinked };
