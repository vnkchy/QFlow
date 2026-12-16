const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { sanitizeUser } = require('../utils/user');
const { logActivity } = require('../utils/activity');
const { requireFields, email, password, optionalString } = require('../utils/validation');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, business_id: user.business_id },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

async function findUserByEmail(emailAddress) {
  const rows = await query(
      `SELECT u.*, b.name AS business_name, b.timezone AS business_timezone, c.name AS counter_name
       FROM users u
       LEFT JOIN businesses b ON b.id = u.business_id
       LEFT JOIN counters c ON c.id = u.counter_id
      WHERE u.email = ? LIMIT 1`,
    [emailAddress]
  );
  return rows[0] || null;
}

async function login(req, res) {
  const body = req.body || {};
  requireFields(body, ['email', 'password']);
  const emailAddress = email(body.email);
  const user = await findUserByEmail(emailAddress);
  if (!user) throw new ApiError(401, 'Email atau password salah');
  if (!user.is_active) throw new ApiError(403, 'Akun Anda sedang dinonaktifkan');

  const valid = await bcrypt.compare(String(body.password), user.password_hash);
  if (!valid) throw new ApiError(401, 'Email atau password salah');

  if (user.business_id) {
    const business = await query('SELECT is_active FROM businesses WHERE id = ?', [user.business_id]);
    if (business.length === 0 || !business[0].is_active) {
      throw new ApiError(403, 'Usaha Anda sedang tidak aktif');
    }
  }

  const token = signToken(user);
  await logActivity({
    businessId: user.business_id,
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    description: `${user.email} login`,
    ipAddress: req.ip
  });

  return success(res, { token, user: sanitizeUser(user) }, 'Login berhasil');
}

async function register(req, res) {
  const body = req.body || {};
  requireFields(body, ['name', 'email', 'password']);
  const emailAddress = email(body.email);
  password(body.password);

  const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [emailAddress]);
  if (existing.length > 0) throw new ApiError(409, 'Email sudah terdaftar');

  const hash = await bcrypt.hash(body.password, 10);
  const result = await query(
    `INSERT INTO users (business_id, name, email, phone, password_hash, role, is_active)
     VALUES (NULL, ?, ?, ?, ?, 'CUSTOMER', 1)`,
    [String(body.name).trim().slice(0, 120), emailAddress, body.phone ? String(body.phone).slice(0, 30) : null, hash]
  );

  const user = await findUserByEmail(emailAddress);
  const token = signToken(user);

  await logActivity({
    businessId: null,
    userId: result.insertId,
    action: 'REGISTER',
    entityType: 'user',
    entityId: result.insertId,
    description: `Customer ${emailAddress} mendaftar`,
    ipAddress: req.ip
  });

  return created(res, { token, user: sanitizeUser(user) }, 'Registrasi berhasil');
}

async function logout(req, res) {
  await logActivity({
    businessId: req.user.business_id,
    userId: req.user.id,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: req.user.id,
    description: `${req.user.email} logout`,
    ipAddress: req.ip
  });
  return success(res, null, 'Logout berhasil');
}

async function me(req, res) {
  return success(res, req.user, 'Profil pengguna');
}

async function updateAccount(req, res) {
  const body = req.body || {};
  const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  if (rows.length === 0) throw new ApiError(404, 'Akun tidak ditemukan');
  const current = rows[0];

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : current.name;
  if (!name) throw new ApiError(422, 'Nama wajib diisi');

  const emailAddress = body.email !== undefined ? email(body.email) : current.email;
  const phone = body.phone !== undefined ? optionalString(body.phone, 30) : current.phone;
  const newPassword =
    body.new_password !== undefined && body.new_password !== null && String(body.new_password) !== ''
      ? String(body.new_password)
      : null;

  const emailChanged = emailAddress !== current.email;
  if (emailChanged || newPassword) {
    if (!body.current_password) {
      throw new ApiError(422, 'Password saat ini wajib diisi untuk mengubah email atau password');
    }
    const valid = await bcrypt.compare(String(body.current_password), current.password_hash);
    if (!valid) throw new ApiError(401, 'Password saat ini salah');
  }

  if (newPassword) {
    password(newPassword);
    if (newPassword === String(body.current_password)) {
      throw new ApiError(422, 'Password baru harus berbeda dari password saat ini');
    }
  }

  if (emailChanged) {
    const existing = await query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [
      emailAddress,
      current.id
    ]);
    if (existing.length > 0) throw new ApiError(409, 'Email sudah terdaftar');
  }

  const passwordHash = newPassword ? await bcrypt.hash(newPassword, 10) : current.password_hash;
  await query('UPDATE users SET name = ?, email = ?, phone = ?, password_hash = ? WHERE id = ?', [
    name,
    emailAddress,
    phone,
    passwordHash,
    current.id
  ]);

  await logActivity({
    businessId: current.business_id,
    userId: current.id,
    action: 'ACCOUNT_UPDATED',
    entityType: 'user',
    entityId: current.id,
    description: `Akun ${emailAddress} diperbarui`,
    ipAddress: req.ip
  });

  const updated = await query(
      `SELECT u.*, b.name AS business_name, b.timezone AS business_timezone, c.name AS counter_name
       FROM users u
       LEFT JOIN businesses b ON b.id = u.business_id
       LEFT JOIN counters c ON c.id = u.counter_id
      WHERE u.id = ? LIMIT 1`,
    [current.id]
  );

  return success(res, { user: sanitizeUser(updated[0]) }, 'Akun diperbarui');
}

module.exports = { login, register, logout, me, updateAccount };
