const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { ensureBusinessAccess } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const {
  requireFields,
  email,
  password,
  optionalString,
  booleanFlag,
  oneOf
} = require('../utils/validation');

function businessFromRequest(req, body = {}) {
  const candidate = req.businessId || body.business_id;
  return ensureBusinessAccess(req.user, candidate);
}

async function assertCounterAssignable(businessId, counterId, excludeUserId = null) {
  if (!counterId) return null;
  const counterRows = await query(
    'SELECT id FROM counters WHERE id = ? AND business_id = ? LIMIT 1',
    [counterId, businessId]
  );
  if (counterRows.length === 0) throw new ApiError(404, 'Loket tidak ditemukan pada usaha ini');

  const assigned = await query(
    `SELECT id, name FROM users
      WHERE counter_id = ? AND business_id = ? AND role = 'STAFF' AND is_active = 1
        AND (? IS NULL OR id <> ?)
      LIMIT 1`,
    [counterId, businessId, excludeUserId, excludeUserId]
  );
  if (assigned.length > 0) {
    throw new ApiError(409, `Loket sudah ditugaskan ke ${assigned[0].name}`);
  }
  return Number(counterId);
}

async function listUsers(req, res) {
  const businessId = businessFromRequest(req);
  const conditions = ['u.business_id = ?'];
  const params = [businessId];

  if (req.query.role) {
    const role = oneOf(String(req.query.role).toUpperCase(), ['BUSINESS_ADMIN', 'STAFF'], 'role');
    conditions.push('u.role = ?');
    params.push(role);
  } else {
    conditions.push("u.role IN ('BUSINESS_ADMIN','STAFF')");
  }
  if (req.query.active !== undefined) {
    conditions.push('u.is_active = ?');
    params.push(booleanFlag(req.query.active, true) ? 1 : 0);
  }
  if (req.query.search) {
    const term = `%${String(req.query.search).trim()}%`;
    conditions.push('(u.name LIKE ? OR u.email LIKE ?)');
    params.push(term, term);
  }

  const rows = await query(
    `SELECT u.id, u.business_id, u.counter_id, u.name, u.email, u.phone, u.role,
            u.is_active, u.created_at, u.updated_at, c.name AS counter_name, c.code AS counter_code
       FROM users u
       LEFT JOIN counters c ON c.id = u.counter_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY u.name ASC`,
    params
  );

  return success(res, rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) })), 'Daftar petugas');
}

async function createUser(req, res) {
  const body = req.body || {};
  const businessId = businessFromRequest(req, body);
  requireFields(body, ['name', 'email', 'password']);
  const emailAddress = email(body.email);
  password(body.password);

  const role = body.role ? String(body.role).toUpperCase() : 'STAFF';
  const allowedRoles = req.user.role === 'SUPER_ADMIN' ? ['BUSINESS_ADMIN', 'STAFF'] : ['STAFF'];
  if (!allowedRoles.includes(role)) {
    throw new ApiError(403, `Anda tidak dapat membuat pengguna dengan role ${role}`);
  }

  const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [emailAddress]);
  if (existing.length > 0) throw new ApiError(409, 'Email sudah terdaftar');

  const counterId =
    role === 'STAFF' ? await assertCounterAssignable(businessId, body.counter_id || null) : null;

  const hash = await bcrypt.hash(body.password, 10);
  const result = await query(
    `INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      businessId,
      counterId,
      String(body.name).trim().slice(0, 120),
      emailAddress,
      optionalString(body.phone, 30),
      hash,
      role,
      booleanFlag(body.is_active, true) ? 1 : 0
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'USER_CREATED',
    entityType: 'user',
    entityId: result.insertId,
    description: `${role} ${emailAddress} dibuat`,
    ipAddress: req.ip
  });

  const rows = await query(
    `SELECT u.id, u.business_id, u.counter_id, u.name, u.email, u.phone, u.role,
            u.is_active, u.created_at, c.name AS counter_name
       FROM users u LEFT JOIN counters c ON c.id = u.counter_id
      WHERE u.id = ?`,
    [result.insertId]
  );
  return created(res, { ...rows[0], is_active: Boolean(rows[0].is_active) }, 'Petugas berhasil dibuat');
}

async function updateUser(req, res) {
  const id = Number(req.params.id);
  const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Pengguna tidak ditemukan');
  const target = rows[0];

  if (target.role === 'SUPER_ADMIN') throw new ApiError(403, 'Akun super admin tidak dapat diubah di sini');
  const businessId = ensureBusinessAccess(req.user, target.business_id);

  if (req.user.role === 'BUSINESS_ADMIN' && target.role !== 'STAFF') {
    throw new ApiError(403, 'Admin usaha hanya dapat mengelola petugas');
  }

  const body = req.body || {};
  const role = body.role ? String(body.role).toUpperCase() : target.role;
  const allowedRoles = req.user.role === 'SUPER_ADMIN' ? ['BUSINESS_ADMIN', 'STAFF'] : ['STAFF'];
  if (!allowedRoles.includes(role)) {
    throw new ApiError(403, `Anda tidak dapat mengubah role menjadi ${role}`);
  }

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : target.name;
  if (!name) throw new ApiError(422, 'Nama wajib diisi');
  const emailAddress = body.email !== undefined ? email(body.email) : target.email;

  if (emailAddress !== target.email) {
    const existing = await query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [
      emailAddress,
      id
    ]);
    if (existing.length > 0) throw new ApiError(409, 'Email sudah terdaftar');
  }

  let counterId = body.counter_id !== undefined ? body.counter_id : target.counter_id;
  if (role !== 'STAFF') counterId = null;
  counterId = await assertCounterAssignable(businessId, counterId, id);

  let passwordHash = target.password_hash;
  if (body.password) {
    password(body.password);
    passwordHash = await bcrypt.hash(body.password, 10);
  }

  const isActive =
    body.is_active !== undefined ? (booleanFlag(body.is_active, true) ? 1 : 0) : target.is_active;

  await query(
    `UPDATE users
        SET name = ?, email = ?, phone = ?, password_hash = ?, role = ?, counter_id = ?, is_active = ?
      WHERE id = ? AND business_id = ?`,
    [
      name,
      emailAddress,
      body.phone !== undefined ? optionalString(body.phone, 30) : target.phone,
      passwordHash,
      role,
      counterId,
      isActive,
      id,
      businessId
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'USER_UPDATED',
    entityType: 'user',
    entityId: id,
    description: `Pengguna ${emailAddress} diperbarui`,
    ipAddress: req.ip
  });

  const updated = await query(
    `SELECT u.id, u.business_id, u.counter_id, u.name, u.email, u.phone, u.role,
            u.is_active, u.created_at, c.name AS counter_name
       FROM users u LEFT JOIN counters c ON c.id = u.counter_id
      WHERE u.id = ?`,
    [id]
  );
  return success(res, { ...updated[0], is_active: Boolean(updated[0].is_active) }, 'Petugas diperbarui');
}

async function deleteUser(req, res) {
  const id = Number(req.params.id);
  if (id === Number(req.user.id)) throw new ApiError(400, 'Anda tidak dapat menonaktifkan akun sendiri');

  const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Pengguna tidak ditemukan');
  const target = rows[0];
  if (target.role === 'SUPER_ADMIN') throw new ApiError(403, 'Akun super admin tidak dapat dihapus');
  const businessId = ensureBusinessAccess(req.user, target.business_id);

  if (req.user.role === 'BUSINESS_ADMIN' && target.role !== 'STAFF') {
    throw new ApiError(403, 'Admin usaha hanya dapat mengelola petugas');
  }

  await query('UPDATE users SET is_active = 0, counter_id = NULL WHERE id = ? AND business_id = ?', [
    id,
    businessId
  ]);

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'USER_DEACTIVATED',
    entityType: 'user',
    entityId: id,
    description: `Pengguna ${target.email} dinonaktifkan`,
    ipAddress: req.ip
  });

  return success(res, { id, deactivated: true }, 'Petugas dinonaktifkan');
}

module.exports = { listUsers, createUser, updateUser, deleteUser };
