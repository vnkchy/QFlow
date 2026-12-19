const QRCode = require('qrcode');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { ensureBusinessAccess } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const { requireFields, optionalString, booleanFlag } = require('../utils/validation');
const realtimeService = require('../services/realtimeService');
const {
  normalizeTime,
  parseOptionalCoordinate,
  parseOptionalDailyLimit,
  parseRadius,
  ensureQrToken,
  makeQrPayload,
  getOpenStatus
} = require('../services/operationalStatus');

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function parseTimezone(value, fallback) {
  if (value === undefined) return fallback;
  const timezone = optionalString(value, 60);
  if (!timezone) throw new ApiError(422, 'Timezone wajib diisi');
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch (error) {
    throw new ApiError(422, 'Timezone tidak valid');
  }
  return timezone;
}

function parseMapsUrl(value) {
  const text = optionalString(value, 500);
  if (!text) return null;
  let url;
  try {
    url = new URL(text);
  } catch (error) {
    throw new ApiError(422, 'Link Google Maps tidak valid');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new ApiError(422, 'Link Google Maps harus diawali http:// atau https://');
  }
  return text;
}

function presentBusiness(row, extra = {}) {
  if (!row) return row;
  const { qr_token: qrToken, ...safe } = row;
  return {
    ...safe,
    is_active: Boolean(row.is_active),
    is_temporarily_closed: Boolean(row.is_temporarily_closed),
    require_qr_scan: Boolean(row.require_qr_scan),
    require_location_validation: Boolean(row.require_location_validation),
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    daily_queue_limit:
      row.daily_queue_limit === null || row.daily_queue_limit === undefined
        ? null
        : Number(row.daily_queue_limit),
    location_radius_m: Number(row.location_radius_m) || 100,
    has_qr: Boolean(qrToken),
    ...extra
  };
}

function statusExtra(status) {
  return {
    is_open: status.is_open,
    status: status.status,
    status_label: status.status_label,
    status_reason: status.status_reason,
    status_message: status.status_message,
    effective_open_time: status.open_time,
    effective_close_time: status.close_time
  };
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
  return success(res, rows.map((row) => presentBusiness(row)), 'Daftar usaha');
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
  const status = getOpenStatus(rows[0], hours);

  return success(res, {
    ...presentBusiness(rows[0], statusExtra(status)),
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

  const openTime =
    body.open_time !== undefined ? normalizeTime(body.open_time, 'Jam buka') : '09:00:00';
  const closeTime =
    body.close_time !== undefined ? normalizeTime(body.close_time, 'Jam tutup') : '21:00:00';
  const timezone = parseTimezone(body.timezone, 'Asia/Jakarta');
  const latitude = parseOptionalCoordinate(body.latitude, 'Latitude', -90, 90);
  const longitude = parseOptionalCoordinate(body.longitude, 'Longitude', -180, 180);
  if ((latitude === null) !== (longitude === null)) {
    throw new ApiError(422, 'Latitude dan longitude harus diisi berpasangan');
  }
  const requireQr = booleanFlag(body.require_qr_scan, false);
  const requireLocation = booleanFlag(body.require_location_validation, false);
  if (requireLocation && (latitude === null || longitude === null)) {
    throw new ApiError(422, 'Lokasi usaha wajib diisi sebelum mengaktifkan validasi lokasi');
  }
  const radius = parseRadius(body.location_radius_m, 100);
  const qrToken = requireQr ? ensureQrToken() : null;

  const businessId = await withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO businesses
        (name, slug, logo_url, address, phone, description, timezone,
         open_time, close_time, is_temporarily_closed, latitude, longitude, google_maps_url,
         daily_queue_limit, require_qr_scan, qr_token, require_location_validation,
         location_radius_m, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        slug,
        optionalString(body.logo_url),
        optionalString(body.address),
        optionalString(body.phone, 30),
        optionalString(body.description, 1000),
        timezone,
        openTime,
        closeTime,
        booleanFlag(body.is_temporarily_closed, false) ? 1 : 0,
        latitude,
        longitude,
        parseMapsUrl(body.google_maps_url),
        parseOptionalDailyLimit(body.daily_queue_limit),
        requireQr ? 1 : 0,
        qrToken,
        requireLocation ? 1 : 0,
        radius,
        booleanFlag(body.is_active, true) ? 1 : 0
      ]
    );
    for (let day = 0; day <= 6; day += 1) {
      await conn.query(
        `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
         VALUES (?, ?, ?, ?, 0)`,
        [result.insertId, day, openTime, closeTime]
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
  return created(res, presentBusiness(rows[0]), 'Usaha berhasil dibuat');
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

  const timezone = parseTimezone(body.timezone, current.timezone);
  const openTime =
    body.open_time !== undefined ? normalizeTime(body.open_time, 'Jam buka') : current.open_time;
  const closeTime =
    body.close_time !== undefined ? normalizeTime(body.close_time, 'Jam tutup') : current.close_time;
  const temporarilyClosed =
    body.is_temporarily_closed !== undefined
      ? booleanFlag(body.is_temporarily_closed, current.is_temporarily_closed)
      : Boolean(current.is_temporarily_closed);

  const currentLat = current.latitude === null ? null : Number(current.latitude);
  const currentLng = current.longitude === null ? null : Number(current.longitude);
  const latitude =
    body.latitude !== undefined
      ? parseOptionalCoordinate(body.latitude, 'Latitude', -90, 90)
      : currentLat;
  const longitude =
    body.longitude !== undefined
      ? parseOptionalCoordinate(body.longitude, 'Longitude', -180, 180)
      : currentLng;
  if ((latitude === null) !== (longitude === null)) {
    throw new ApiError(422, 'Latitude dan longitude harus diisi berpasangan');
  }

  const requireQr =
    body.require_qr_scan !== undefined
      ? booleanFlag(body.require_qr_scan, current.require_qr_scan)
      : Boolean(current.require_qr_scan);
  const requireLocation =
    body.require_location_validation !== undefined
      ? booleanFlag(body.require_location_validation, current.require_location_validation)
      : Boolean(current.require_location_validation);
  if (requireLocation && (latitude === null || longitude === null)) {
    throw new ApiError(422, 'Lokasi usaha wajib diisi sebelum mengaktifkan validasi lokasi');
  }

  const qrToken = requireQr ? ensureQrToken(current.qr_token) : current.qr_token;
  const dailyLimit =
    body.daily_queue_limit !== undefined
      ? parseOptionalDailyLimit(body.daily_queue_limit)
      : current.daily_queue_limit === null
        ? null
        : Number(current.daily_queue_limit);
  const radius =
    body.location_radius_m !== undefined
      ? parseRadius(body.location_radius_m, Number(current.location_radius_m) || 100)
      : Number(current.location_radius_m) || 100;
  const mapsUrl =
    body.google_maps_url !== undefined
      ? parseMapsUrl(body.google_maps_url)
      : current.google_maps_url;

  await query(
    `UPDATE businesses
        SET name = ?, logo_url = ?, address = ?, phone = ?, description = ?, timezone = ?, is_active = ?,
            open_time = ?, close_time = ?, is_temporarily_closed = ?, latitude = ?, longitude = ?,
            google_maps_url = ?, daily_queue_limit = ?, require_qr_scan = ?, qr_token = ?,
            require_location_validation = ?, location_radius_m = ?
      WHERE id = ?`,
    [
      name,
      body.logo_url !== undefined ? optionalString(body.logo_url) : current.logo_url,
      body.address !== undefined ? optionalString(body.address) : current.address,
      body.phone !== undefined ? optionalString(body.phone, 30) : current.phone,
      body.description !== undefined ? optionalString(body.description, 1000) : current.description,
      timezone,
      isActive,
      openTime,
      closeTime,
      temporarilyClosed ? 1 : 0,
      latitude,
      longitude,
      mapsUrl,
      dailyLimit,
      requireQr ? 1 : 0,
      qrToken,
      requireLocation ? 1 : 0,
      radius,
      id
    ]
  );

  await logActivity({
    businessId: id,
    userId: req.user.id,
    action: 'BUSINESS_UPDATED',
    entityType: 'business',
    entityId: id,
    description: `Informasi dan pengaturan usaha diperbarui`,
    ipAddress: req.ip
  });
  realtimeService.emitBusinessUpdate(id, { action: 'UPDATED' });

  const updated = await query('SELECT * FROM businesses WHERE id = ?', [id]);
  const hours = await query(
    'SELECT * FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC',
    [id]
  );
  const status = getOpenStatus(updated[0], hours);
  return success(
    res,
    presentBusiness(updated[0], statusExtra(status)),
    'Usaha diperbarui'
  );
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
      const openTime = isClosed ? null : normalizeTime(item.open_time || '09:00:00', 'Jam buka');
      const closeTime = isClosed ? null : normalizeTime(item.close_time || '21:00:00', 'Jam tutup');
      await conn.query(
        `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE open_time = VALUES(open_time),
                                 close_time = VALUES(close_time),
                                 is_closed = VALUES(is_closed)`,
        [id, day, openTime, closeTime, isClosed ? 1 : 0]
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
  realtimeService.emitBusinessUpdate(id, { action: 'HOURS_UPDATED' });

  const rows = await query(
    'SELECT * FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC',
    [id]
  );
  return success(res, rows.map((row) => ({ ...row, is_closed: Boolean(row.is_closed) })), 'Jam operasional disimpan');
}

async function buildQrResponse(business) {
  let qrPayload = null;
  let qrImage = null;
  if (business.qr_token) {
    qrPayload = makeQrPayload(business);
    qrImage = await QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 360
    });
  }
  return {
    business_id: Number(business.id),
    require_qr_scan: Boolean(business.require_qr_scan),
    has_qr: Boolean(business.qr_token),
    qr_payload: qrPayload,
    qr_image: qrImage
  };
}

async function getBusinessQr(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const rows = await query('SELECT * FROM businesses WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  const data = await buildQrResponse(rows[0]);
  return success(res, data, 'QR usaha');
}

async function regenerateBusinessQr(req, res) {
  const id = ensureBusinessAccess(req.user, req.params.id);
  const rows = await query('SELECT * FROM businesses WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  const token = ensureQrToken(null);
  await query('UPDATE businesses SET qr_token = ? WHERE id = ?', [token, id]);
  await logActivity({
    businessId: id,
    userId: req.user.id,
    action: 'BUSINESS_QR_REGENERATED',
    entityType: 'business',
    entityId: id,
    description: 'QR usaha dibuat ulang',
    ipAddress: req.ip
  });
  realtimeService.emitBusinessUpdate(id, { action: 'QR_UPDATED' });
  const data = await buildQrResponse({ ...rows[0], qr_token: token });
  return success(res, data, 'QR usaha berhasil dibuat');
}

module.exports = {
  listBusinesses,
  getBusiness,
  createBusiness,
  updateBusiness,
  getOperatingHours,
  updateOperatingHours,
  getBusinessQr,
  regenerateBusinessQr
};
