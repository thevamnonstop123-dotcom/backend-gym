'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const { StaffNotFoundError, safeStaff, staffFindOptions } = require('./staff.service');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

const MAX_DIMENSION = 4096;
const MAX_PIXELS = MAX_DIMENSION * MAX_DIMENSION;
const IMAGE_REFERENCE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i;
const DEFAULT_STORAGE_DIRECTORY = path.resolve(__dirname, '../../../uploads/staff');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Signatures are checked before Sharp so unsupported formats never reach libvips.
// Client MIME headers and file names are intentionally ignored.
const IMAGE_SIGNATURES = Object.freeze({
  jpeg: (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  png: (buffer) => buffer.length >= PNG_SIGNATURE.length && buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE),
  webp: (buffer) => buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
});

class StaffImageNotFoundError extends Error {
  constructor() {
    super('The staff profile image was not found.');
    this.status = 404;
    this.code = 'STAFF_IMAGE_NOT_FOUND';
    markSafeApplicationError(this);
  }
}

class InvalidImageError extends Error {
  constructor(message = 'The uploaded file is not a supported image.') {
    super(message);
    this.status = 415;
    this.code = 'INVALID_IMAGE';
    markSafeApplicationError(this);
  }
}

class StaffImageUnavailableError extends Error {
  constructor() {
    super('Unable to manage the staff profile image. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_IMAGE_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

function getDependencies(overrides = {}) {
  return {
    models: overrides.models || require('../../models'),
    storageDirectory: overrides.storageDirectory || process.env.STAFF_IMAGE_STORAGE_DIR || DEFAULT_STORAGE_DIRECTORY,
    sharp: overrides.sharp || sharp,
    fs: overrides.fs || fs,
    randomUUID: overrides.randomUUID || crypto.randomUUID,
    log: overrides.log || console.error
  };
}

function isSafeImageReference(reference) {
  return typeof reference === 'string' && IMAGE_REFERENCE_PATTERN.test(reference);
}

function imagePath(storageDirectory, reference) {
  if (!isSafeImageReference(reference)) {
    return null;
  }

  const resolved = path.resolve(storageDirectory, reference);
  return resolved.startsWith(`${path.resolve(storageDirectory)}${path.sep}`) ? resolved : null;
}

async function removeStoredImage(reference, dependencies) {
  const filePath = imagePath(dependencies.storageDirectory, reference);
  if (!filePath) return;
  try {
    await dependencies.fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      dependencies.log('Unable to remove a staff profile image.');
    }
  }
}

function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new InvalidImageError();
  }

  for (const [format, matches] of Object.entries(IMAGE_SIGNATURES)) {
    if (matches(buffer)) {
      return format;
    }
  }

  throw new InvalidImageError('The image must be a non-animated JPEG, PNG, or WebP no larger than 4096 by 4096 pixels.');
}

async function processImage(file, dependencies) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    const error = new Error('An image file is required.');
    error.status = 400;
    error.code = 'IMAGE_REQUIRED';
      throw markSafeApplicationError(error);
  }

  const detectedFormat = detectImageFormat(file.buffer);

  let metadata;
  try {
    metadata = await dependencies.sharp(file.buffer, { animated: false, limitInputPixels: MAX_PIXELS }).metadata();
  } catch (_error) {
    throw new InvalidImageError();
  }

  if (metadata.format !== detectedFormat || !metadata.width || !metadata.height ||
    metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION || (metadata.pages && metadata.pages > 1)) {
    throw new InvalidImageError('The image must be a non-animated JPEG, PNG, or WebP no larger than 4096 by 4096 pixels.');
  }

  await dependencies.fs.mkdir(dependencies.storageDirectory, { recursive: true, mode: 0o700 });
  const reference = `${dependencies.randomUUID()}.webp`;
  const filePath = imagePath(dependencies.storageDirectory, reference);
  try {
    await dependencies.sharp(file.buffer, { animated: false, limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toFile(filePath);
    await dependencies.fs.chmod(filePath, 0o600);
  } catch (_error) {
    await removeStoredImage(reference, dependencies);
    throw new InvalidImageError();
  }
  return reference;
}

async function updateImageReference(staffId, reference, dependencies) {
  const { sequelize, Staff } = dependencies.models;
  let transaction;
  try {
    transaction = await sequelize.transaction();
    const staff = await Staff.findByPk(staffId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!staff) throw new StaffNotFoundError();
    const previousReference = staff.image;
    await staff.update({ image: reference }, { transaction });
    const responseStaff = await Staff.findByPk(staffId, {
      ...staffFindOptions(dependencies.models),
      transaction
    });
    await transaction.commit();
    return { staff: responseStaff, previousReference };
  } catch (error) {
    if (!transaction) {
      error.newReferenceSafeToRemove = true;
    } else if (!transaction.finished) {
      await transaction.rollback();
      error.newReferenceSafeToRemove = true;
    } else if (transaction.finished === 'rollback') {
      error.newReferenceSafeToRemove = true;
    }
    throw error;
  }
}

async function uploadStaffImage(staffId, file, overrides = {}) {
  const dependencies = getDependencies(overrides);
  const reference = await processImage(file, dependencies);
  try {
    const { staff, previousReference } = await updateImageReference(staffId, reference, dependencies);
    await removeStoredImage(previousReference, dependencies);
    return safeStaff(staff);
  } catch (error) {
    if (error.newReferenceSafeToRemove) {
      await removeStoredImage(reference, dependencies);
    }
    if (error instanceof StaffNotFoundError) throw error;
    throw new StaffImageUnavailableError();
  }
}

async function getStaffImage(staffId, overrides = {}) {
  const dependencies = getDependencies(overrides);
  try {
    const staff = await dependencies.models.Staff.findByPk(staffId, { attributes: ['staffId', 'image'] });
    if (!staff) throw new StaffNotFoundError();
    const filePath = imagePath(dependencies.storageDirectory, staff.image);
    if (!filePath) throw new StaffImageNotFoundError();
    try {
      return await dependencies.fs.readFile(filePath);
    } catch (error) {
      if (error.code === 'ENOENT') throw new StaffImageNotFoundError();
      throw error;
    }
  } catch (error) {
    if (error instanceof StaffNotFoundError || error instanceof StaffImageNotFoundError) throw error;
    throw new StaffImageUnavailableError();
  }
}

async function deleteStaffImage(staffId, overrides = {}) {
  const dependencies = getDependencies(overrides);
  try {
    const { staff, previousReference } = await updateImageReference(staffId, null, dependencies);
    await removeStoredImage(previousReference, dependencies);
    return safeStaff(staff);
  } catch (error) {
    if (error instanceof StaffNotFoundError) throw error;
    throw new StaffImageUnavailableError();
  }
}

module.exports = {
  DEFAULT_STORAGE_DIRECTORY,
  InvalidImageError,
  StaffImageNotFoundError,
  StaffImageUnavailableError,
  deleteStaffImage,
  getStaffImage,
  imagePath,
  isSafeImageReference,
  processImage,
  uploadStaffImage
};
