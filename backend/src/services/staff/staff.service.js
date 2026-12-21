
'use strict';

const { Op } = require('sequelize');
const ROLES = require('../../constants/rbac/roles');
const { isApiAssignableRole } = require('../../constants/rbac/api-assignable-roles');
const { API_ASSIGNABLE_ROLES } = require('../../constants/rbac/api-assignable-roles');
const { hashPassword } = require('../../utils/password');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

const SYSTEM_ROLE_NAMES = new Set(Object.values(ROLES));
const STAFF_ATTRIBUTES = [
  'staffId', 'fullName', 'phone', 'contactEmail', 'position', 'hireDate',
  'salaryType', 'baseSalary', 'image', 'status'
];
const USER_ATTRIBUTES = ['userId', 'email', 'status'];
const ROLE_ATTRIBUTES = ['roleId', 'name'];

class DuplicateEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.status = 409;
    this.code = 'EMAIL_ALREADY_EXISTS';
    markSafeApplicationError(this);
  }
}

class ExistingAccountNotFoundError extends Error {
  constructor() {
    super('The selected account was not found.');
    this.status = 404;
    this.code = 'ACCOUNT_NOT_FOUND';
    markSafeApplicationError(this);
  }
}

class AccountUnavailableError extends Error {
  constructor() {
    super('The selected account is unavailable.');
    this.status = 409;
    this.code = 'ACCOUNT_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class AdminProvisioningForbiddenError extends Error {
  constructor() {
    super('Admin accounts can only be provisioned through the trusted local CLI.');
    this.status = 403;
    this.code = 'ADMIN_PROVISIONING_FORBIDDEN';
    markSafeApplicationError(this);
  }
}

class AccountAlreadyLinkedError extends Error {
  constructor() {
    super('The selected account is already linked to a staff record.');
    this.status = 409;
    this.code = 'ACCOUNT_ALREADY_LINKED';
    markSafeApplicationError(this);
  }
}

class RoleUnavailableError extends Error {
  constructor() {
    super('The selected role is unavailable.');
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
    markSafeApplicationError(this);
  }
}

class StaffCreationUnavailableError extends Error {
  constructor() {
    super('Unable to create the staff record. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_CREATION_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class StaffNotFoundError extends Error {
  constructor() {
    super('The staff record was not found.');
    this.status = 404;
    this.code = 'STAFF_NOT_FOUND';
    markSafeApplicationError(this);
  }
}

class StaffReadUnavailableError extends Error {
  constructor() {
    super('Unable to retrieve staff records. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_READ_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class StaffUpdateUnavailableError extends Error {
  constructor() {
    super('Unable to update the staff record. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_UPDATE_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class StaffPhoneAlreadyExistsError extends Error {
  constructor() {
    super('The phone number is already assigned to another staff record.');
    this.status = 409;
    this.code = 'STAFF_PHONE_ALREADY_EXISTS';
    markSafeApplicationError(this);
  }
}

class StaffContactEmailAlreadyExistsError extends Error {
  constructor() {
    super('The contact email is already assigned to another staff record.');
    this.status = 409;
    this.code = 'STAFF_CONTACT_EMAIL_ALREADY_EXISTS';
    markSafeApplicationError(this);
  }
}

class StaffAccountRequiredError extends Error {
  constructor() {
    super('The staff record does not have a linked account.');
    this.status = 409;
    this.code = 'STAFF_ACCOUNT_REQUIRED';
    markSafeApplicationError(this);
  }
}

class AdminRoleChangeForbiddenError extends Error {
  constructor() {
    super('Admin account roles cannot be changed through the API.');
    this.status = 403;
    this.code = 'ADMIN_ROLE_CHANGE_FORBIDDEN';
    markSafeApplicationError(this);
  }
}

class StaffRoleChangeForbiddenError extends Error {
  constructor() {
    super('You cannot change this staff account role.');
    this.status = 403;
    this.code = 'STAFF_ROLE_CHANGE_FORBIDDEN';
    markSafeApplicationError(this);
  }
}

class StaffRoleChangeUnavailableError extends Error {
  constructor() {
    super('Unable to change the staff role. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_ROLE_CHANGE_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class StaffStatusChangeUnavailableError extends Error {
  constructor() {
    super('Unable to change the staff account status. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_STATUS_CHANGE_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class StaffStatusChangeForbiddenError extends Error {
  constructor() {
    super('You cannot change this staff account status.');
    this.status = 403;
    this.code = 'STAFF_STATUS_CHANGE_FORBIDDEN';
    markSafeApplicationError(this);
  }
}

class StaffAccountAssignmentConflictError extends Error {
  constructor(message) {
    super(message);
    this.status = 409;
    this.code = 'STAFF_ACCOUNT_ASSIGNMENT_CONFLICT';
    markSafeApplicationError(this);
  }
}

class StaffAccountAssignmentUnavailableError extends Error {
  constructor() {
    super('Unable to assign the staff account. Please try again later.');
    this.status = 500;
    this.code = 'STAFF_ACCOUNT_ASSIGNMENT_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

function isUniqueConstraintError(error) {
  return error?.name === 'SequelizeUniqueConstraintError';
}

function getUniqueConstraintFields(error) {
  return [
    ...(error?.errors || []).flatMap((detail) => [detail.path, detail.validatorKey]),
    ...Object.keys(error?.fields || {}),
    error?.constraint
  ].filter((field) => typeof field === 'string');
}

function staffContactConflict(error) {
  if (!isUniqueConstraintError(error)) {
    return null;
  }

  const fields = getUniqueConstraintFields(error);

  if (fields.some((field) => field === 'phone' || field.includes('staff_phone_unique'))) {
    return new StaffPhoneAlreadyExistsError();
  }

  if (fields.some((field) => field === 'contact_email' || field === 'contactEmail' || field.includes('staff_contact_email_unique'))) {
    return new StaffContactEmailAlreadyExistsError();
  }

  return null;
}

function accountAssignmentConflict(error) {
  if (!isUniqueConstraintError(error)) {
    return null;
  }

  const fields = getUniqueConstraintFields(error);

  if (fields.some((field) => field === 'email' || field.includes('users_email_unique') || field.includes('users.email'))) {
    return new DuplicateEmailError();
  }

  if (fields.some((field) => field === 'userId' || field.includes('staff_user_id_unique') || field.includes('staff.user_id'))) {
    return new StaffAccountAssignmentConflictError('The account is already linked to a staff record.');
  }

  return null;
}

function staffValues(staff, userId) {
  return {
    userId,
    fullName: staff.fullName,
    phone: staff.phone,
    contactEmail: staff.contactEmail,
    position: staff.position,
    hireDate: staff.hireDate,
    salaryType: staff.salaryType,
    baseSalary: staff.baseSalary,
    status: 'Active'
  };
}

function safeUser(user, role = user?.role) {
  if (!user) {
    return null;
  }

  return {
    userId: user.userId,
    email: user.email,
    status: user.status,
    role: role ? { roleId: role.roleId, name: role.name } : null
  };
}

function formatBaseSalary(baseSalary) {
  if (baseSalary === null || baseSalary === undefined) {
    return null;
  }

  const [integer, fraction = ''] = String(baseSalary).split('.');
  return `${integer}.${fraction.padEnd(2, '0').slice(0, 2)}`;
}

function safeStaff(staff, user = staff.user) {
  return {
    staffId: staff.staffId,
    fullName: staff.fullName,
    phone: staff.phone,
    contactEmail: staff.contactEmail,
    position: staff.position,
    hireDate: staff.hireDate,
    salaryType: staff.salaryType ?? null,
    baseSalary: formatBaseSalary(staff.baseSalary),
    image: staff.image ?? null,
    status: staff.status,
    user: safeUser(user)
  };
}

function staffInclude(User, Role) {
  return [{
    model: User,
    as: 'user',
    required: false,
    attributes: USER_ATTRIBUTES,
    include: [{ model: Role, as: 'role', required: false, attributes: ROLE_ATTRIBUTES }]
  }];
}

function staffFindOptions({ User, Role }) {
  return { attributes: STAFF_ATTRIBUTES, include: staffInclude(User, Role) };
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildListWhere({ search, status }) {
  const conditions = [];

  if (status) {
    conditions.push({ status });
  }

  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`;

    conditions.push({
      [Op.or]: [
        { fullName: { [Op.like]: pattern } },
        { phone: { [Op.like]: pattern } },
        { contactEmail: { [Op.like]: pattern } },
        { position: { [Op.like]: pattern } }
      ]
    });
  }

  if (conditions.length === 0) {
    return undefined;
  }

  return conditions.length === 1 ? conditions[0] : { [Op.and]: conditions };
}

function getDependencies(overrides) {
  return {
    models: overrides.models || require('../../models'),
    hashPassword: overrides.hashPassword || hashPassword
  };
}

async function createStaffWithoutAccount(staff, { Staff }) {
  const createdStaff = await Staff.create(staffValues(staff, null));
  return safeStaff(createdStaff, null);
}

async function createStaffWithNewAccount(staff, dependencies) {
  const { models, hashPassword: hash } = dependencies;
  const { sequelize, Role, User, Staff } = models;
  const passwordHash = await hash(staff.account.password);

  if (!isApiAssignableRole(staff.account.role)) {
    throw new AdminProvisioningForbiddenError();
  }

  return sequelize.transaction(async (transaction) => {
    const existingUser = await User.findOne({
      where: { email: staff.account.email },
      attributes: ['userId'],
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (existingUser) {
      throw new DuplicateEmailError();
    }

    const role = await Role.findOne({
      where: { name: staff.account.role },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!role) {
      throw new RoleUnavailableError();
    }

    const user = await User.create({
      email: staff.account.email,
      passwordHash,
      roleId: role.roleId,
      status: 'Active',
      authVersion: 0
    }, { transaction });

    const createdStaff = await Staff.create(staffValues(staff, user.userId), { transaction });

    return safeStaff(createdStaff, safeUser(user, role));
  });
}

async function createStaffWithExistingAccount(staff, { models }) {
  const { sequelize, Role, User, Staff } = models;

  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(staff.account.userId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!user) {
      throw new ExistingAccountNotFoundError();
    }

    const role = await Role.findByPk(user.roleId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (role && !isApiAssignableRole(role.name)) {
      throw new AdminProvisioningForbiddenError();
    }

    if (user.status !== 'Active' || !role) {
      throw new AccountUnavailableError();
    }

    const existingStaff = await Staff.findOne({
      where: { userId: user.userId },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (existingStaff) {
      throw new AccountAlreadyLinkedError();
    }

    const createdStaff = await Staff.create(staffValues(staff, user.userId), { transaction });

    return safeStaff(createdStaff, safeUser(user, role));
  });
}

async function createStaff(staff, overrides = {}) {
  const dependencies = getDependencies(overrides);
  const { User, Role } = dependencies.models;
  const { actingUser } = overrides;

  try {
    // Resolve the acting user's role from the database.
    // Do not rely on role information supplied by the client.
    if (!actingUser?.userId) {
      const error = new Error('You do not have permission to create staff.');
      error.status = 403;
      error.code = 'STAFF_CREATE_FORBIDDEN';
      markSafeApplicationError(error);
      throw error;
    }

    const actor = await User.findByPk(actingUser.userId);

    if (!actor || actor.status !== 'Active') {
      const error = new Error('You do not have permission to create staff.');
      error.status = 403;
      error.code = 'STAFF_CREATE_FORBIDDEN';
      markSafeApplicationError(error);
      throw error;
    }

    const actorRole = await Role.findByPk(actor.roleId);
    const actorRoleName = actorRole?.name;

    if (![ROLES.ADMIN, ROLES.RECEPTIONIST].includes(actorRoleName)) {
      const error = new Error('You do not have permission to create staff.');
      error.status = 403;
      error.code = 'STAFF_CREATE_FORBIDDEN';
      markSafeApplicationError(error);
      throw error;
    }

    // Receptionists may create staff records, but cannot create or link login accounts.
    if (
      actorRoleName === ROLES.RECEPTIONIST &&
      staff.account.mode !== 'none'
    ) {
      const error = new Error('Only Admin can create or assign staff login accounts.');
      error.status = 403;
      error.code = 'STAFF_ACCOUNT_CREATE_FORBIDDEN';
      markSafeApplicationError(error);
      throw error;
    }

    if (staff.account.mode === 'none') {
      return await createStaffWithoutAccount(staff, dependencies.models);
    }

    if (staff.account.mode === 'new') {
      return await createStaffWithNewAccount(staff, dependencies);
    }

    return await createStaffWithExistingAccount(staff, dependencies);
  } catch (error) {
    if (
      error instanceof DuplicateEmailError ||
      error instanceof ExistingAccountNotFoundError ||
      error instanceof AccountUnavailableError ||
      error instanceof AdminProvisioningForbiddenError ||
      error instanceof AccountAlreadyLinkedError ||
      error instanceof RoleUnavailableError ||
      error.code === 'STAFF_CREATE_FORBIDDEN' ||
      error.code === 'STAFF_ACCOUNT_CREATE_FORBIDDEN'
    ) {
      throw error;
    }

    const contactConflict = staffContactConflict(error);

    if (contactConflict) {
      throw contactConflict;
    }

    if (isUniqueConstraintError(error)) {
      throw staff.account.mode === 'new'
        ? new DuplicateEmailError()
        : new AccountAlreadyLinkedError();
    }

    throw new StaffCreationUnavailableError();
  }
}

async function listStaff(query, overrides = {}) {
  const { models } = getDependencies(overrides);
  const { Staff } = models;

  try {
    const result = await Staff.findAndCountAll({
      ...staffFindOptions(models),
      where: buildListWhere(query),
      distinct: true,
      col: 'staff_id',
      order: [['staffId', 'ASC']],
      limit: query.limit,
      offset: (query.page - 1) * query.limit
    });

    const total = result.count;

    return {
      staff: result.rows.map((staff) => safeStaff(staff)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit)
      }
    };
  } catch (error) {
    throw new StaffReadUnavailableError();
  }
}

async function findStaff(staffId, models) {
  const staff = await models.Staff.findByPk(staffId, staffFindOptions(models));

  if (!staff) {
    throw new StaffNotFoundError();
  }

  return staff;
}

async function getStaffById(staffId, overrides = {}) {
  const { models } = getDependencies(overrides);

  try {
    return safeStaff(await findStaff(staffId, models));
  } catch (error) {
    if (error instanceof StaffNotFoundError) {
      throw error;
    }

    throw new StaffReadUnavailableError();
  }
}

async function updateStaff(staffId, values, overrides = {}) {
  const { models } = getDependencies(overrides);

  try {
    const staff = await findStaff(staffId, models);
    await staff.update(values);

    return safeStaff(staff);
  } catch (error) {
    if (error instanceof StaffNotFoundError) {
      throw error;
    }

    const contactConflict = staffContactConflict(error);

    if (contactConflict) {
      throw contactConflict;
    }

    throw new StaffUpdateUnavailableError();
  }
}

async function changeStaffRole(staffId, roleName, actingUserId, overrides = {}) {
  const { models } = getDependencies(overrides);
  const { sequelize, Role, Staff, User } = models;

  if (!SYSTEM_ROLE_NAMES.has(roleName)) {
    throw new RoleUnavailableError();
  }

  if (!isApiAssignableRole(roleName)) {
    throw new AdminRoleChangeForbiddenError();
  }

  try {
    const preflightStaff = await Staff.findByPk(staffId, {
      attributes: ['staffId', 'userId']
    });

    if (!preflightStaff) {
      throw new StaffNotFoundError();
    }

    return await sequelize.transaction(async (transaction) => {
      const userIds = [...new Set([actingUserId, preflightStaff.userId].filter(Boolean))]
        .sort((left, right) => left - right);

      const users = await User.findAll({
        where: { userId: { [Op.in]: userIds } },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['userId', 'ASC']]
      });

      const usersById = new Map(users.map((user) => [user.userId, user]));
      const actingUser = usersById.get(actingUserId);
      const targetUser = preflightStaff.userId
        ? usersById.get(preflightStaff.userId)
        : null;

      const roles = await Role.findAll({
        where: { name: Object.values(ROLES) },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['roleId', 'ASC']]
      });

      const rolesById = new Map(roles.map((role) => [role.roleId, role]));
      const rolesByName = new Map(roles.map((role) => [role.name, role]));
      const actingRole = actingUser && rolesById.get(actingUser.roleId);
      const targetRole = targetUser && rolesById.get(targetUser.roleId);
      const requestedRole = rolesByName.get(roleName);

      const staffRows = await Staff.findAll({
        where: {
          [Op.or]: [
            { staffId },
            { userId: actingUserId },
            ...(preflightStaff.userId ? [{ userId: preflightStaff.userId }] : [])
          ]
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['staffId', 'ASC']]
      });

      const staff = staffRows.find((record) => record.staffId === staffId);
      const actingStaff = staffRows.find((record) => record.userId === actingUserId);

      if (
        !actingUser ||
        !actingRole ||
        actingRole.name !== ROLES.ADMIN ||
        actingUser.status !== 'Active' ||
        (actingStaff && actingStaff.status !== 'Active')
      ) {
        throw new StaffRoleChangeForbiddenError();
      }

      if (!staff) {
        throw new StaffNotFoundError();
      }

      if (!staff.userId || !targetUser || staff.userId !== targetUser.userId) {
        throw new StaffAccountRequiredError();
      }

      if (!targetRole || !requestedRole) {
        throw new RoleUnavailableError();
      }

      if (!isApiAssignableRole(targetRole.name)) {
        throw new AdminRoleChangeForbiddenError();
      }

      if (targetUser.userId === actingUserId) {
        throw new StaffRoleChangeForbiddenError();
      }

      if (targetRole.roleId !== requestedRole.roleId) {
        await targetUser.update({ roleId: requestedRole.roleId }, { transaction });
      }

      return safeStaff(staff, safeUser(targetUser, requestedRole));
    });
  } catch (error) {
    if (
      error instanceof StaffNotFoundError ||
      error instanceof StaffAccountRequiredError ||
      error instanceof RoleUnavailableError ||
      error instanceof AdminRoleChangeForbiddenError ||
      error instanceof StaffRoleChangeForbiddenError
    ) {
      throw error;
    }

    throw new StaffRoleChangeUnavailableError();
  }
}

async function assignStaffAccount(staffId, account, actingUserId, overrides = {}) {
  const { models, hashPassword: hash } = getDependencies(overrides);
  const { sequelize, Role, Staff, User } = models;
  const passwordHash = account.mode === 'new' ? await hash(account.password) : null;

  try {
    const preflightStaff = await Staff.findByPk(staffId, { attributes: ['staffId', 'userId'] });

    if (!preflightStaff) {
      throw new StaffNotFoundError();
    }

    return await sequelize.transaction(async (transaction) => {
      const userIds = [...new Set([actingUserId, account.userId].filter(Boolean))]
        .sort((left, right) => left - right);

      const lockedUsers = await User.findAll({
        where: { userId: { [Op.in]: userIds } },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['userId', 'ASC']]
      });

      const usersById = new Map(lockedUsers.map((user) => [user.userId, user]));
      const actingUser = usersById.get(actingUserId);
      let selectedUser = account.mode === 'existing' ? usersById.get(account.userId) : null;

      if (account.mode === 'existing' && !selectedUser) {
        throw new ExistingAccountNotFoundError();
      }

      if (account.mode === 'new') {
        selectedUser = await User.findOne({
          where: { email: account.email },
          attributes: ['userId'],
          transaction,
          lock: transaction.LOCK.UPDATE
        });

        if (selectedUser) {
          throw new DuplicateEmailError();
        }
      }

      const roles = await Role.findAll({
        where: { name: Object.values(ROLES) },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['roleId', 'ASC']]
      });

      const rolesById = new Map(roles.map((role) => [role.roleId, role]));
      const rolesByName = new Map(roles.map((role) => [role.name, role]));
      const actingRole = actingUser && rolesById.get(actingUser.roleId);
      const selectedRole = account.mode === 'existing'
        ? rolesById.get(selectedUser.roleId)
        : rolesByName.get(account.role);

      const staffRows = await Staff.findAll({
        where: {
          [Op.or]: [
            { staffId },
            { userId: actingUserId },
            ...(account.mode === 'existing' ? [{ userId: account.userId }] : [])
          ]
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['staffId', 'ASC']]
      });

      const staff = staffRows.find((record) => record.staffId === staffId);
      const actingStaff = staffRows.find((record) => record.userId === actingUserId);
      const selectedUserStaff = account.mode === 'existing'
        ? staffRows.find((record) => record.userId === account.userId)
        : null;

      if (
        !actingUser ||
        !actingRole ||
        actingRole.name !== ROLES.ADMIN ||
        actingUser.status !== 'Active' ||
        (actingStaff && actingStaff.status !== 'Active')
      ) {
        throw new StaffRoleChangeForbiddenError();
      }

      if (!staff) {
        throw new StaffNotFoundError();
      }

      if (staff.status !== 'Active') {
        throw new StaffAccountAssignmentConflictError('Inactive staff cannot be assigned an account.');
      }

      if (staff.userId) {
        throw new StaffAccountAssignmentConflictError('The staff record already has a linked account.');
      }

      if (!selectedRole) {
        throw new RoleUnavailableError();
      }

      if (!isApiAssignableRole(selectedRole.name)) {
        throw new AdminProvisioningForbiddenError();
      }

      if (account.mode === 'existing') {
        if (selectedUser.status !== 'Active') {
          throw new AccountUnavailableError();
        }

        if (selectedUserStaff) {
          throw new AccountAlreadyLinkedError();
        }
      } else {
        selectedUser = await User.create({
          email: account.email,
          passwordHash,
          roleId: selectedRole.roleId,
          status: 'Active',
          authVersion: 0
        }, { transaction });
      }

      await staff.update({ userId: selectedUser.userId }, { transaction });

      return safeStaff(staff, safeUser(selectedUser, selectedRole));
    });
  } catch (error) {
    if (
      error instanceof StaffNotFoundError ||
      error instanceof ExistingAccountNotFoundError ||
      error instanceof DuplicateEmailError ||
      error instanceof AccountUnavailableError ||
      error instanceof AccountAlreadyLinkedError ||
      error instanceof AdminProvisioningForbiddenError ||
      error instanceof RoleUnavailableError ||
      error instanceof StaffRoleChangeForbiddenError ||
      error instanceof StaffAccountAssignmentConflictError
    ) {
      throw error;
    }

    const conflict = accountAssignmentConflict(error);

    if (conflict) {
      throw conflict;
    }

    throw new StaffAccountAssignmentUnavailableError();
  }
}

async function changeStaffStatus(staffId, status, actingUserId, overrides = {}) {
  const { models } = getDependencies(overrides);
  const { sequelize, User, Role, Staff, AuthSession } = models;

  try {
    const preflight = await Staff.findByPk(staffId, { attributes: ['staffId', 'userId'] });

    if (!preflight) {
      throw new StaffNotFoundError();
    }

    return await sequelize.transaction(async (transaction) => {
      const userIds = [...new Set([actingUserId, preflight.userId].filter(Boolean))]
        .sort((a, b) => a - b);

      const users = await User.findAll({
        where: { userId: { [Op.in]: userIds } },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['userId', 'ASC']]
      });

      const byId = new Map(users.map((user) => [user.userId, user]));
      const actor = byId.get(actingUserId);
      const targetUser = preflight.userId ? byId.get(preflight.userId) : null;

      const roles = await Role.findAll({
        where: { name: Object.values(ROLES) },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['roleId', 'ASC']]
      });

      const rolesById = new Map(roles.map((role) => [role.roleId, role]));
      const rows = await Staff.findAll({
        where: {
          [Op.or]: [
            { staffId },
            { userId: actingUserId },
            ...(preflight.userId ? [{ userId: preflight.userId }] : [])
          ]
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['staffId', 'ASC']]
      });

      const staff = rows.find((record) => record.staffId === staffId);
      const actorStaff = rows.find((record) => record.userId === actingUserId);
      const actorRole = actor && rolesById.get(actor.roleId);
      const targetRole = targetUser && rolesById.get(targetUser.roleId);

      if (
        !actor ||
        !actorRole ||
        actorRole.name !== ROLES.ADMIN ||
        actor.status !== 'Active' ||
        (actorStaff && actorStaff.status !== 'Active')
      ) {
        throw new StaffStatusChangeForbiddenError();
      }

      if (!staff) {
        throw new StaffNotFoundError();
      }

      if (staff.userId !== preflight.userId) {
        throw new StaffStatusChangeUnavailableError();
      }

      if (staff.userId && (!targetUser || !targetRole)) {
        throw new StaffStatusChangeUnavailableError();
      }

      if (targetRole?.name === ROLES.ADMIN) {
        throw new AdminRoleChangeForbiddenError();
      }

      if (targetUser?.userId === actingUserId && status === 'Inactive') {
        throw new StaffStatusChangeForbiddenError();
      }

      if (staff.status !== status) {
        if (status === 'Inactive' && targetUser) {
          await AuthSession.update(
            { revokedAt: new Date() },
            { where: { userId: targetUser.userId, revokedAt: null }, transaction }
          );

          await targetUser.update(
            { authVersion: targetUser.authVersion + 1 },
            { transaction }
          );
        }

        await staff.update({ status }, { transaction });
      }

      return safeStaff(staff, targetUser ? safeUser(targetUser, targetRole) : null);
    });
  } catch (error) {
    if (
      error instanceof StaffNotFoundError ||
      error instanceof AdminRoleChangeForbiddenError ||
      error instanceof StaffStatusChangeForbiddenError
    ) {
      throw error;
    }

    throw new StaffStatusChangeUnavailableError();
  }
}

module.exports = {
  AccountAlreadyLinkedError,
  AccountUnavailableError,
  AdminRoleChangeForbiddenError,
  AdminProvisioningForbiddenError,
  DuplicateEmailError,
  ExistingAccountNotFoundError,
  RoleUnavailableError,
  StaffCreationUnavailableError,
  StaffContactEmailAlreadyExistsError,
  StaffNotFoundError,
  StaffReadUnavailableError,
  StaffPhoneAlreadyExistsError,
  StaffAccountRequiredError,
  StaffAccountAssignmentConflictError,
  StaffAccountAssignmentUnavailableError,
  StaffRoleChangeForbiddenError,
  StaffRoleChangeUnavailableError,
  StaffStatusChangeForbiddenError,
  StaffStatusChangeUnavailableError,
  StaffUpdateUnavailableError,
  buildListWhere,
  createStaff,
  changeStaffRole,
  assignStaffAccount,
  changeStaffStatus,
  escapeLikePattern,
  getStaffById,
  listStaff,
  safeStaff,
  staffFindOptions,
  updateStaff
};
