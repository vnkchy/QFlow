const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { sanitizeUser } = require('../utils/user');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new ApiError(401, 'Token autentikasi tidak ditemukan');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch (error) {
      throw new ApiError(401, 'Token tidak valid atau sudah kedaluwarsa');
    }

    const rows = await query(
      `SELECT u.*, b.name AS business_name, b.timezone AS business_timezone,
              b.is_active AS business_active,
              c.name AS counter_name, c.is_active AS counter_active
         FROM users u
         LEFT JOIN businesses b ON b.id = u.business_id
         LEFT JOIN counters c ON c.id = u.counter_id
        WHERE u.id = ? LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) throw new ApiError(401, 'Akun tidak ditemukan');
    const row = rows[0];
    if (!row.is_active) throw new ApiError(403, 'Akun Anda sedang dinonaktifkan');
    if (row.business_id && !row.business_active) {
      throw new ApiError(403, 'Usaha Anda sedang tidak aktif');
    }

    req.user = sanitizeUser(row);
    req.authToken = token;

    if (req.user.role === 'SUPER_ADMIN') {
      const candidate =
        req.query.business_id || req.body?.business_id || req.params?.business_id || null;
      req.businessId = candidate ? Number.parseInt(candidate, 10) : null;
    } else {
      req.businessId = req.user.business_id;
    }

    next();
  } catch (error) {
    next(error);
  }
}

function authorize(...roles) {
  return function roleGuard(req, res, next) {
    if (!req.user) return next(new ApiError(401, 'Silakan login terlebih dahulu'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Anda tidak memiliki hak akses untuk aksi ini'));
    }
    return next();
  };
}

function requireBusiness(req, res, next) {
  if (!req.businessId) {
    return next(new ApiError(400, 'business_id wajib ditentukan'));
  }
  return next();
}

function ensureBusinessAccess(user, businessId) {
  if (!businessId) throw new ApiError(400, 'business_id wajib ditentukan');
  if (user.role === 'SUPER_ADMIN') return Number(businessId);
  if (Number(user.business_id) !== Number(businessId)) {
    throw new ApiError(403, 'Anda tidak memiliki akses ke data usaha ini');
  }
  return Number(businessId);
}

module.exports = { authenticate, authorize, requireBusiness, ensureBusinessAccess };
