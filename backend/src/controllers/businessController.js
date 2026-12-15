const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { ensureBusinessAccess } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const { requireFields, optionalString, booleanFlag } = require('../utils/validation');

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

async function listBusinesses(req, res) {
  let rows;
  if (req.user.role === 'SUPER_ADMIN') {
    rows = await query(
      `SELECT b.*,
              (SELECT COUNT(*) FROM services s WHERE s.business_id = b.id AND s.is_active = 1) AS service_count,
              (SELECT COUNT(*) FROM users u WHERE u.business_id = b.id AND u.role = 'STAFF' AND u.is_active = 1) AS staff_count,
              (SELECT COUNT(*) FROM counters c WHERE c.business_id = b.id AND c.is_active = 1) AS counter_count
         FROM businesses b
        ORDER BY b.name ASC`
    );
  } else {
    if (!req.user.business_id) throw new ApiError(403, 'Akun Anda tidak terhubung ke usaha');
    rows = await query(
      `SELECT b.*,
              (SELECT COUNT(*) FROM services s WHERE s.business_id = b.id AND s.is_active = 1) AS service_count,
              (SELECT COUNT(*) FROM users u WHERE u.business_id = b.id AND u.role = 'STAFF' AND u.is_active = 1) AS staff_count,
              (SELECT COUNT(*) FROM counters c WHERE c.business_id = b.id AND c.is_active = 1) AS counter_count
         FROM businesses b
        WHERE b.id = ?`,
      [req.user.business_id]
    );
  }
  return success(res, rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) })), 'Daftar usaha');
}

async function getBusiness(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const rows = await query('SELECT * FROM businesses WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');

  const [services, counters, hours, staff] = await Promise.all([
    query('SELECT * FROM services WHERE business_id = ? ORDER BY name ASC', [id]),
    query('SELECT * FROM counters WHERE business_id = ? ORDER BY name ASC', [id]),
    query('SELECT * FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC', [id]),
    query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.counter_id, c.name AS counter_name
         FROM users u
         LEFT JOIN counters c ON c.id = u.counter_id
        WHERE u.business_id = ? AND u.role IN ('BUSINESS_ADMIN','STAFF')
        ORDER BY u.name ASC`,
      [id]
    )
  ]);

  return success(res, {
    ...rows[0],
    is_active: Boolean(rows[0].is_active),
    services: services.map((item) => ({ ...item, is_active: Boolean(item.is_active) })),
    counters: counters.map((item) => ({ ...item, is_active: Boolean(item.is_active) })),
    operating_hours: hours.map((item) => ({ ...item, is_closed: Boolean(item.is_closed) })),
    staff: staff.map((item) => ({ ...item, is_active: Boolean(item.is_active) }))
  });
}

async function createBusiness(req, res) {
  const body = req.body || {};
  requireFields(body, ['name']);
  const name = String(body.name).trim().slice(0, 120);
  const baseSlug = slugify(name) || `business-${Date.now()}`;
  let slug = baseSlug;
  const existing = await query('SELECT id FROM businesses WHERE slug = ? LIMIT 1', [slug]);
  if (existing.length > 0) slug = `${baseSlug}-${Date.now().toString().slice(-5)}`;

  const businessId = await withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        slug,
        optionalString(body.logo_url),
        optionalString(body.address),
        optionalString(body.phone, 30),
        optionalString(body.description, 1000),
        optionalString(body.timezone, 60) || 'Asia/Jakarta',
        booleanFlag(body.is_active, true) ? 1 : 0
      ]
    );
    for (let day = 0; day <= 6; day += 1) {
      await conn.query(
        `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
         VALUES (?, ?, '09:00:00', '21:00:00', 0)`,
        [result.insertId, day]
      );
    }
    return result.insertId;
  });

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'BUSINESS_CREATED',
    entityType: 'business',
    entityId: businessId,
    description: `Usaha ${name} dibuat`,
    ipAddress: req.ip
  });

  const rows = await query('SELECT * FROM businesses WHERE id = ?', [businessId]);
  return created(res, rows[0], 'Usaha berhasil dibuat');
}

async function updateBusiness(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const body = req.body || {};
  const rows = await query('SELECT * FROM businesses WHERE id = ?', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  const current = rows[0];

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : current.name;
  if (!name) throw new ApiError(422, 'Nama usaha wajib diisi');

  const isActive =
    req.user.role === 'SUPER_ADMIN' && body.is_active !== undefined
      ? booleanFlag(body.is_active, current.is_active) ? 1 : 0
      : current.is_active;

  await query(
    `UPDATE businesses
        SET name = ?, logo_url = ?, address = ?, phone = ?, description = ?, timezone = ?, is_active = ?
      WHERE id = ?`,
    [
      name,
      body.logo_url !== undefined ? optionalString(body.logo_url) : current.logo_url,
      body.address !== undefined ? optionalString(body.address) : current.address,
      body.phone !== undefined ? optionalString(body.phone, 30) : current.phone,
      body.description !== undefined ? optionalString(body.description, 1000) : current.description,
      body.timezone !== undefined ? optionalString(body.timezone, 60) || current.timezone : current.timezone,
      isActive,
      id
    ]
  );

  await logActivity({
    businessId: id,
    userId: req.user.id,
    action: 'BUSINESS_UPDATED',
    entityType: 'business',
    entityId: id,
    description: `Informasi usaha diperbarui`,
    ipAddress: req.ip
  });

  const updated = await query('SELECT * FROM businesses WHERE id = ?', [id]);
  return success(res, { ...updated[0], is_active: Boolean(updated[0].is_active) }, 'Usaha diperbarui');
}

async function getOperatingHours(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const rows = await query(
    'SELECT * FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC',
    [id]
  );
  return success(res, rows.map((row) => ({ ...row, is_closed: Boolean(row.is_closed) })), 'Jam operasional');
}

async function updateOperatingHours(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const hours = Array.isArray(req.body?.hours) ? req.body.hours : null;
  if (!hours) throw new ApiError(422, 'hours harus berupa array');

  await withTransaction(async (conn) => {
    for (const item of hours) {
      const day = Number(item.day_of_week);
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        throw new ApiError(422, 'day_of_week harus 0-6');
      }
      const isClosed = booleanFlag(item.is_closed, false);
      await conn.query(
        `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE open_time = VALUES(open_time),
                                 close_time = VALUES(close_time),
                                 is_closed = VALUES(is_closed)`,
        [
          id,
          day,
          isClosed ? null : item.open_time || '09:00:00',
          isClosed ? null : item.close_time || '21:00:00',
          isClosed ? 1 : 0
        ]
      );
    }
  });

  await logActivity({
    businessId: id,
    userId: req.user.id,
    action: 'OPERATING_HOURS_UPDATED',
    entityType: 'business',
    entityId: id,
    description: 'Jam operasional diperbarui',
    ipAddress: req.ip
  });

  const rows = await query(
    'SELECT * FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC',
    [id]
  );
  return success(res, rows.map((row) => ({ ...row, is_closed: Boolean(row.is_closed) })), 'Jam operasional disimpan');
}

module.exports = {
  listBusinesses,
  getBusiness,
  createBusiness,
  updateBusiness,
  getOperatingHours,
  updateOperatingHours
};
