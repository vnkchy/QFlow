const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success } = require('../utils/response');
const { logActivity } = require('../utils/activity');
const { email, password, optionalString, booleanFlag } = require('../utils/validation');

function scopedBusinessId(req) {
  if (req.user.role === 'SUPER_ADMIN') return req.businessId || null;
  return req.user.business_id || null;
}

async function assertCustomerVisible(req, customerId) {
  const businessId = scopedBusinessId(req);
  if (!businessId) return;
  const linked = await query(
    'SELECT 1 FROM queues WHERE customer_id = ? AND business_id = ? LIMIT 1',
    [customerId, businessId]
  );
  if (linked.length === 0) {
    throw new ApiError(403, 'Pelanggan tidak terkait dengan usaha ini');
  }
}

async function listCustomers(req, res) {
  const businessId = scopedBusinessId(req);
  const conditions = ["u.role = 'CUSTOMER'"];
  const params = [];

  if (businessId) {
    conditions.push(
      'EXISTS (SELECT 1 FROM queues qx WHERE qx.customer_id = u.id AND qx.business_id = ?)'
    );
    params.push(businessId);
  }
  if (req.query.active !== undefined) {
    conditions.push('u.is_active = ?');
    params.push(booleanFlag(req.query.active, true) ? 1 : 0);
  }
  if (req.query.search) {
    const term = `%${String(req.query.search).trim()}%`;
    conditions.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
    params.push(term, term, term);
  }

  const queueFilter = businessId ? 'AND q.business_id = ?' : '';
  const queueParams = businessId ? [businessId, businessId] : [];
  const rows = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at, u.updated_at,
            (SELECT COUNT(*) FROM queues q WHERE q.customer_id = u.id ${queueFilter}) AS queue_count,
            (SELECT MAX(q.created_at) FROM queues q WHERE q.customer_id = u.id ${queueFilter}) AS last_queue_at
       FROM users u
      WHERE ${conditions.join(' AND ')}
      ORDER BY u.name ASC`,
    [...queueParams, ...params]
  );

  return success(
    res,
    rows.map((row) => ({
      ...row,
      is_active: Boolean(row.is_active),
      queue_count: Number(row.queue_count || 0)
    })),
    'Daftar pelanggan'
  );
}

async function updateCustomer(req, res) {
  const id = Number(req.params.id);
  const rows = await query("SELECT * FROM users WHERE id = ? AND role = 'CUSTOMER' LIMIT 1", [id]);
  if (rows.length === 0) throw new ApiError(404, 'Pelanggan tidak ditemukan');
  const target = rows[0];

  await assertCustomerVisible(req, target.id);

  const body = req.body || {};
  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : target.name;
  if (!name) throw new ApiError(422, 'Nama wajib diisi');
  const emailAddress = body.email !== undefined ? email(body.email) : target.email;

  if (emailAddress !== target.email) {
    const existing = await query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [
      emailAddress,
      target.id
    ]);
    if (existing.length > 0) throw new ApiError(409, 'Email sudah terdaftar');
  }

  let passwordHash = target.password_hash;
  if (body.password) {
    password(body.password);
    passwordHash = await bcrypt.hash(body.password, 10);
  }

  const isActive =
    req.user.role === 'SUPER_ADMIN' && body.is_active !== undefined
      ? booleanFlag(body.is_active, true)
        ? 1
        : 0
      : target.is_active;

  await query(
    `UPDATE users
        SET name = ?, email = ?, phone = ?, password_hash = ?, is_active = ?
      WHERE id = ? AND role = 'CUSTOMER'`,
    [
      name,
      emailAddress,
      body.phone !== undefined ? optionalString(body.phone, 30) : target.phone,
      passwordHash,
      isActive,
      target.id
    ]
  );

  await logActivity({
    businessId: scopedBusinessId(req),
    userId: req.user.id,
    action: 'CUSTOMER_UPDATED',
    entityType: 'user',
    entityId: target.id,
    description: `Akun pelanggan ${emailAddress} diperbarui`,
    ipAddress: req.ip
  });

  return success(
    res,
    {
      id: target.id,
      name,
      email: emailAddress,
      phone: body.phone !== undefined ? optionalString(body.phone, 30) : target.phone,
      is_active: Boolean(isActive),
      password_reset: Boolean(body.password)
    },
    'Akun pelanggan diperbarui'
  );
}

module.exports = { listCustomers, updateCustomer };
