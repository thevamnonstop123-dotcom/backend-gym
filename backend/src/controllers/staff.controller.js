
'use strict';

const {
  createStaff: createStaffRecord,
  assignStaffAccount: assignStaffAccountRecord,
  changeStaffStatus: changeStaffStatusRecord,
  changeStaffRole: changeStaffRoleRecord,
  getStaffById: getStaffRecord,
  listStaff: listStaffRecords,
  updateStaff: updateStaffRecord
} = require('../services/staff/staff.service');

const {
  deleteStaffImage: deleteStaffImageRecord,
  getStaffImage: getStaffImageRecord,
  uploadStaffImage: uploadStaffImageRecord
} = require('../services/staff/staff-image.service');

function createCreateStaffHandler(staffService) {
  return async function createStaff(req, res, next) {
    try {
      const staff = await staffService(
        req.validated.body,
        {
          actingUser: req.user
        }
      );

      res.status(201).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const createStaff = createCreateStaffHandler(createStaffRecord);

function createListStaffHandler(staffService) {
  return async function listStaff(req, res, next) {
    try {
      const result = await staffService(req.validated.query);
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  };
}

const listStaff = createListStaffHandler(listStaffRecords);

function createGetStaffByIdHandler(staffService) {
  return async function getStaffById(req, res, next) {
    try {
      const staff = await staffService(req.validated.params.staffId);
      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const getStaffById = createGetStaffByIdHandler(getStaffRecord);

function createUpdateStaffHandler(staffService) {
  return async function updateStaff(req, res, next) {
    try {
      const staff = await staffService(
        req.validated.params.staffId,
        req.validated.body
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const updateStaff = createUpdateStaffHandler(updateStaffRecord);

function createChangeStaffRoleHandler(staffService) {
  return async function changeStaffRole(req, res, next) {
    try {
      const staff = await staffService(
        req.validated.params.staffId,
        req.validated.body.role,
        req.user.userId
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const changeStaffRole = createChangeStaffRoleHandler(changeStaffRoleRecord);

function createAssignStaffAccountHandler(staffService) {
  return async function assignStaffAccount(req, res, next) {
    try {
      const staff = await staffService(
        req.validated.params.staffId,
        req.validated.body,
        req.user.userId
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const assignStaffAccount = createAssignStaffAccountHandler(assignStaffAccountRecord);

function createChangeStaffStatusHandler(staffService) {
  return async function changeStaffStatus(req, res, next) {
    try {
      const staff = await staffService(
        req.validated.params.staffId,
        req.validated.body.status,
        req.user.userId
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const changeStaffStatus = createChangeStaffStatusHandler(changeStaffStatusRecord);

function createUploadStaffImageHandler(staffImageService) {
  return async function uploadStaffImage(req, res, next) {
    try {
      const staff = await staffImageService(
        req.validated.params.staffId,
        req.file
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

function createGetStaffImageHandler(staffImageService) {
  return async function getStaffImage(req, res, next) {
    try {
      const image = await staffImageService(
        req.validated.params.staffId
      );

      res.status(200)
        .set('content-type', 'image/webp')
        .set('cache-control', 'private, no-store')
        .set('x-content-type-options', 'nosniff')
        .send(image);
    } catch (error) {
      next(error);
    }
  };
}

function createDeleteStaffImageHandler(staffImageService) {
  return async function deleteStaffImage(req, res, next) {
    try {
      const staff = await staffImageService(
        req.validated.params.staffId
      );

      res.status(200).json({ data: { staff } });
    } catch (error) {
      next(error);
    }
  };
}

const uploadStaffImage = createUploadStaffImageHandler(uploadStaffImageRecord);
const getStaffImage = createGetStaffImageHandler(getStaffImageRecord);
const deleteStaffImage = createDeleteStaffImageHandler(deleteStaffImageRecord);

module.exports = {
  assignStaffAccount,
  changeStaffStatus,
  changeStaffRole,
  createCreateStaffHandler,
  createChangeStaffRoleHandler,
  createAssignStaffAccountHandler,
  createChangeStaffStatusHandler,
  createDeleteStaffImageHandler,
  createGetStaffByIdHandler,
  createGetStaffImageHandler,
  createListStaffHandler,
  createUploadStaffImageHandler,
  createUpdateStaffHandler,
  createStaff,
  getStaffById,
  getStaffImage,
  listStaff,
  uploadStaffImage,
  deleteStaffImage,
  updateStaff
};
