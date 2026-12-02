'use strict';

const { createUserAccount } = require('../services/user.service');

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

module.exports = { createCreateUserHandler, createUser };
