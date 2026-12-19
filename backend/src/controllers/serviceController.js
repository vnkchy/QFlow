const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { ensureBusinessAccess } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const realtimeService = require('../services/realtimeService');
const {
  requireFields,
  optionalString,
  positiveInt,
  nonNegativeNumber,
  booleanFlag
} = require('../utils/validation');

function businessFromRequest(req, body = {}) {
  const candidate = req.businessId || body.business_id;
  return ensureBusinessAccess(req.user, candidate);
}

function normalizePrefix(value, fallbackName = '') {
  const raw = String(value || fallbackName || 'A')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  return raw || 'A';
}

function optionalPrice(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  return nonNegativeNumber(value, 'price');
}

async function listServices(req, res) {
  const businessId = businessFromRequest(req);
  const conditions = ['business_id = ?'];
  const params = [businessId];
  if (req.query.active !== undefined) {
    conditions.push('is_active = ?');
    params.push(booleanFlag(req.query.active, true) ? 1 : 0);
  }
  if (req.query.search) {
    conditions.push('name LIKE ?');
    params.push(`%${String(req.query.search).trim()}%`);
  }
  const rows = await query(
    `SELECT s.*,
            (SELECT COUNT(*) FROM queues q WHERE q.business_id = s.business_id AND q.service_id = s.id AND q.queue_date = CURDATE()) AS today_queues
       FROM services s
      WHERE ${conditions.join(' AND ')}
      ORDER BY s.name ASC`,
    params
  );
  return success(res, rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) })), 'Daftar layanan');
}

async function createService(req, res) {
  const body = req.body || {};
  const businessId = businessFromRequest(req, body);
  requireFields(body, ['name']);
  const name = String(body.name).trim().slice(0, 120);
  const duration = positiveInt(body.estimated_duration ?? 15, 'estimated_duration');

  const result = await query(
    `INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      businessId,
      name,
      optionalString(body.description),
      optionalPrice(body.price),
      duration,
      normalizePrefix(body.prefix, name),
      booleanFlag(body.is_active, true) ? 1 : 0
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'SERVICE_CREATED',
    entityType: 'service',
    entityId: result.insertId,
    description: `Layanan ${name} dibuat`,
    ipAddress: req.ip
  });

  const rows = await query('SELECT * FROM services WHERE id = ?', [result.insertId]);
  realtimeService.emitBusinessUpdate(businessId, { action: 'SERVICE_CREATED' });
  return created(res, { ...rows[0], is_active: Boolean(rows[0].is_active) }, 'Layanan berhasil dibuat');
}

async function updateService(req, res) {
  const id = Number(req.params.id);
  const existing = await query('SELECT * FROM services WHERE id = ?', [id]);
  if (existing.length === 0) throw new ApiError(404, 'Layanan tidak ditemukan');
  const service = existing[0];
  const businessId = ensureBusinessAccess(req.user, service.business_id);
  const body = req.body || {};

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : service.name;
  if (!name) throw new ApiError(422, 'Nama layanan wajib diisi');
  const duration =
    body.estimated_duration !== undefined
      ? positiveInt(body.estimated_duration, 'estimated_duration')
      : service.estimated_duration;
  const prefix =
    body.prefix !== undefined ? normalizePrefix(body.prefix, name) : service.prefix;
  const price = body.price !== undefined ? optionalPrice(body.price) : service.price;
  const isActive =
    body.is_active !== undefined ? (booleanFlag(body.is_active, true) ? 1 : 0) : service.is_active;

  await query(
    `UPDATE services
        SET name = ?, description = ?, price = ?, estimated_duration = ?, prefix = ?, is_active = ?
      WHERE id = ? AND business_id = ?`,
    [
      name,
      body.description !== undefined ? optionalString(body.description) : service.description,
      price,
      duration,
      prefix,
      isActive,
      id,
      businessId
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'SERVICE_UPDATED',
    entityType: 'service',
    entityId: id,
    description: `Layanan ${name} diperbarui`,
    ipAddress: req.ip
  });

  const rows = await query('SELECT * FROM services WHERE id = ?', [id]);
  realtimeService.emitBusinessUpdate(businessId, { action: 'SERVICE_UPDATED' });
  return success(res, { ...rows[0], is_active: Boolean(rows[0].is_active) }, 'Layanan diperbarui');
}

async function deleteService(req, res) {
  const id = Number(req.params.id);
  const existing = await query('SELECT * FROM services WHERE id = ?', [id]);
  if (existing.length === 0) throw new ApiError(404, 'Layanan tidak ditemukan');
  const service = existing[0];
  const businessId = ensureBusinessAccess(req.user, service.business_id);

  const queueRows = await query('SELECT COUNT(*) AS total FROM queues WHERE service_id = ?', [id]);
  const queueCount = Number(queueRows[0]?.total) || 0;

  if (queueCount > 0) {
    await query('UPDATE services SET is_active = 0 WHERE id = ? AND business_id = ?', [id, businessId]);
    await logActivity({
      businessId,
      userId: req.user.id,
      action: 'SERVICE_DEACTIVATED',
      entityType: 'service',
      entityId: id,
      description: `Layanan ${service.name} dinonaktifkan karena memiliki riwayat antrean`,
      ipAddress: req.ip
    });
    realtimeService.emitBusinessUpdate(businessId, { action: 'SERVICE_DEACTIVATED' });
    return success(
      res,
      { id, soft_deleted: true },
      'Layanan dinonaktifkan karena sudah memiliki riwayat antrean'
    );
  }

  await query('DELETE FROM services WHERE id = ? AND business_id = ?', [id, businessId]);
  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'SERVICE_DELETED',
    entityType: 'service',
    entityId: id,
    description: `Layanan ${service.name} dihapus`,
    ipAddress: req.ip
  });
  realtimeService.emitBusinessUpdate(businessId, { action: 'SERVICE_DELETED' });
  return success(res, { id, soft_deleted: false }, 'Layanan dihapus');
}

module.exports = { listServices, createService, updateService, deleteService };
