'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const test = require('node:test');
const {
  DEFAULT_STORAGE_DIRECTORY,
  InvalidImageError,
  deleteStaffImage,
  getStaffImage,
  imagePath,
  processImage,
  uploadStaffImage
} = require('../../src/services/staff/staff-image.service');

test('default image storage remains in backend/uploads/staff after service organization', () => {
  assert.equal(DEFAULT_STORAGE_DIRECTORY, path.resolve(__dirname, '../../uploads/staff'));
});

async function imageBuffer(format, width = 8, height = 8) {
  return sharp({ create: { width, height, channels: 3, background: '#336699' } })[format]().toBuffer();
}

function createModels(staff, { failUpdate = false } = {}) {
  return {
    sequelize: {
      async transaction() {
        const transaction = {
          LOCK: { UPDATE: 'UPDATE' },
          finished: null,
          async commit() { this.finished = 'commit'; },
          async rollback() { this.finished = 'rollback'; }
        };
        return transaction;
      }
    },
    Staff: {
      async findByPk(staffId) {
        if (staffId !== 7) return null;
        if (failUpdate) throw new Error('forced database failure');
        return staff;
      }
    }
  };
}

test('image upload and deletion load and safely serialize an optional linked account', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  const staff = {
    staffId: 7, fullName: 'Linked Image Staff', phone: null, contactEmail: null,
    position: null, hireDate: null, salaryType: null, baseSalary: null, image: null, status: 'Active',
    user: { userId: 8, email: 'linked@example.test', status: 'Active', role: { roleId: 3, name: 'Trainer' }, passwordHash: 'never-returned', authVersion: 5 },
    async update(values) { Object.assign(this, values); }
  };
  const models = createModels(staff);
  models.User = {};
  models.Role = {};
  const findOptions = [];
  const originalFindByPk = models.Staff.findByPk;
  models.Staff.findByPk = async (staffId, options) => {
    findOptions.push(options);
    return originalFindByPk(staffId, options);
  };

  try {
    const overrides = {
      models, storageDirectory, sharp, fs,
      randomUUID: () => '00000000-0000-4000-8000-000000000001'
    };
    const uploaded = await uploadStaffImage(7, { buffer: await imageBuffer('png') }, overrides);
    const deleted = await deleteStaffImage(7, overrides);
    assert.deepEqual(uploaded.user, {
      userId: 8, email: 'linked@example.test', status: 'Active', role: { roleId: 3, name: 'Trainer' }
    });
    assert.deepEqual(deleted.user, uploaded.user);
    assert.equal(JSON.stringify(uploaded).includes('passwordHash'), false);
    assert.equal(JSON.stringify(uploaded).includes('authVersion'), false);
    assert.equal(findOptions.length, 4);
    assert.equal(findOptions[0].lock, 'UPDATE');
    assert.equal(findOptions[0].include, undefined);
    assert.equal(findOptions[1].include?.[0]?.as, 'user');
    assert.equal(findOptions[1].lock, undefined);
    assert.equal(findOptions[2].lock, 'UPDATE');
    assert.equal(findOptions[2].include, undefined);
    assert.equal(findOptions[3].include?.[0]?.as, 'user');
    assert.equal(findOptions[3].lock, undefined);
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});

test('processImage creates private storage and image permissions for JPEG, PNG, and WebP files', async () => {
  const storageRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  const storageDirectory = path.join(storageRoot, 'private', 'staff');
  try {
    let number = 0;
    for (const format of ['jpeg', 'png', 'webp']) {
      const reference = await processImage(
        { buffer: await imageBuffer(format) },
        { storageDirectory, sharp, fs, randomUUID: () => `00000000-0000-4000-8000-${String(++number).padStart(12, '0')}` }
      );
      const output = await sharp(await fs.readFile(path.join(storageDirectory, reference))).metadata();
      const permissions = (await fs.stat(path.join(storageDirectory, reference))).mode & 0o777;
      const directoryPermissions = (await fs.stat(storageDirectory)).mode & 0o777;
      const parentDirectoryPermissions = (await fs.stat(path.dirname(storageDirectory))).mode & 0o777;
      assert.equal(output.format, 'webp');
      assert.equal(output.width, 8);
      assert.equal(output.height, 8);
      if (process.platform !== 'win32') {
        // Windows ACLs do not expose equivalent Unix mode bits through stat().
        assert.equal(permissions, 0o600);
        assert.equal(directoryPermissions, 0o700);
        assert.equal(parentDirectoryPermissions, 0o700);
      }
    }
  } finally {
    await fs.rm(storageRoot, { recursive: true, force: true });
  }
});

test('processImage rejects corrupt, unsupported, and oversized-dimension input', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  try {
    await assert.rejects(
      () => processImage({ buffer: Buffer.from('not an image') }, { storageDirectory, sharp, fs }),
      InvalidImageError
    );
    await assert.rejects(
      async () => processImage(
        { buffer: await imageBuffer('png', 4097, 1) },
        { storageDirectory, sharp, fs }
      ),
      InvalidImageError
    );
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});

test('processImage rejects unsupported and truncated buffers before invoking Sharp', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  let sharpCalls = 0;
  const countingSharp = (...args) => { sharpCalls += 1; return sharp(...args); };
  const overrides = { storageDirectory, sharp: countingSharp, fs };

  try {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9000" height="9000"></svg>');
    const gif = Buffer.from('GIF89a');
    const unsupported = [
      svg,
      gif,
      Buffer.alloc(0),
      Buffer.from('89504e470d0a1a0a', 'hex').subarray(0, 4),
      Buffer.from([0xff, 0xd8, 0xff])
    ];

    for (const [index, buffer] of unsupported.entries()) {
      await assert.rejects(
        () => processImage({ buffer }, overrides),
        (error) => error instanceof InvalidImageError && error.status === 415 && error.code === 'INVALID_IMAGE'
      );
      // Only the truncated JPEG carries a supported signature; Sharp still rejects it.
      const expectedSharpCalls = index === unsupported.length - 1 ? 1 : 0;
      assert.equal(sharpCalls, expectedSharpCalls);
      sharpCalls = 0;
    }
    assert.deepEqual(await fs.readdir(storageDirectory), []);
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});

test('processImage rejects a decoded format that disagrees with the detected signature', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  const mismatchedSharp = () => ({ metadata: async () => ({ format: 'gif', width: 8, height: 8 }) });
  try {
    await assert.rejects(
      async () => processImage(
        { buffer: await imageBuffer('jpeg') },
        { storageDirectory, sharp: mismatchedSharp, fs }
      ),
      InvalidImageError
    );
    assert.deepEqual(await fs.readdir(storageDirectory), []);
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});

test('upload, retrieval, replacement, and deletion preserve the staff record and files', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  const staff = {
    staffId: 7, fullName: 'Image Staff', phone: '09123456789', contactEmail: null,
    position: null, hireDate: null, salaryType: 'monthly', baseSalary: '100.00', image: null,
    status: 'Active', user: null,
    async update(values) { Object.assign(this, values); }
  };
  let number = 0;
  const overrides = {
    models: createModels(staff), storageDirectory, sharp, fs,
    randomUUID: () => `00000000-0000-4000-8000-${String(++number).padStart(12, '0')}`
  };
  try {
    const uploaded = await uploadStaffImage(7, { buffer: await imageBuffer('jpeg') }, overrides);
    const firstReference = uploaded.image;
    assert.match(firstReference, /\.webp$/);
    assert.equal(uploaded.baseSalary, '100.00');
    assert.equal((await getStaffImage(7, overrides)).subarray(0, 4).toString('ascii'), 'RIFF');

    const replaced = await uploadStaffImage(7, { buffer: await imageBuffer('png') }, overrides);
    assert.notEqual(replaced.image, firstReference);
    await assert.rejects(() => fs.access(path.join(storageDirectory, firstReference)));

    const deleted = await deleteStaffImage(7, overrides);
    assert.equal(deleted.image, null);
    await assert.rejects(() => getStaffImage(7, overrides), { code: 'STAFF_IMAGE_NOT_FOUND' });
    assert.equal(imagePath(storageDirectory, '../unsafe.webp'), null);
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});

test('upload removes a new file after a confirmed transaction rollback', async () => {
  const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-images-'));
  const staff = { staffId: 7, image: null };
  try {
    const file = { buffer: await imageBuffer('webp') };
    await assert.rejects(
      () => uploadStaffImage(7, file, {
        models: createModels(staff, { failUpdate: true }), storageDirectory, sharp, fs,
        randomUUID: () => '00000000-0000-4000-8000-000000000001', log: () => {}
      }),
      { code: 'STAFF_IMAGE_UNAVAILABLE' }
    );
    assert.deepEqual(await fs.readdir(storageDirectory), []);
  } finally {
    await fs.rm(storageDirectory, { recursive: true, force: true });
  }
});
