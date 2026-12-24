"use strict";
const router = require("express").Router();
const authenticate = require("../middleware/auth/authenticate");
const authorize = require("../middleware/auth/authorize");
const P = require("../constants/rbac/permissions");
const validator = require("../validators/trainer.validator");
const controller = require("../controllers/trainer.controller");
router.use(authenticate);
router.get(
  "/",
  authorize(...P.TRAINER_READ),
  validator.validateList,
  controller.list,
);
router.get(
  "/:trainerId",
  authorize(...P.TRAINER_READ),
  validator.validateId,
  controller.detail,
);
router.post(
  "/",
  authorize(...P.TRAINER_CREATE),
  validator.validateCreate,
  controller.create,
);
router.put(
  "/:trainerId",
  authorize(...P.TRAINER_UPDATE),
  validator.validateId,
  validator.validateUpdate,
  controller.update,
);
router.delete(
  "/:trainerId",
  authorize(...P.TRAINER_DELETE),
  validator.validateId,
  controller.remove,
);
module.exports = router;
