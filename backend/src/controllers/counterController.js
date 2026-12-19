const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const { ensureBusinessAccess } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');
const realtimeService = require('../services/realtimeService');
const { requireFields, optionalString, booleanFlag } = require('../utils/validation');

function businessFromRequest(req, body = {}) {
  const candidate = req.businessId || body.business_id;
  return ensureBusinessAccess(req.user, candidate);
}

async function listCounters(req, res) {
  const businessId = businessFromRequest(req);
  const rows = await query(
    `SELECT c.*,
            u.id AS staff_id,
            u.name AS staff_name,
            (SELECT COUNT(*) FROM queues q
              WHERE q.business_id = c.business_id AND q.counter_id = c.id AND q.queue_date = CURDATE()
                AND q.status IN ('CALLED','SERVING')) AS active_queues
       FROM counters c
       LEFT JOIN users u ON u.counter_id = c.id AND u.role = 'STAFF' AND u.is_active = 1
      WHERE c.business_id = ?
      ORDER BY c.name ASC`,
    [businessId]
  );
  return success(res, rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) })), 'Daftar loket');
}

async function createCounter(req, res) {
  const body = req.body || {};
  const businessId = businessFromRequest(req, body);
  requireFields(body, ['name']);

  const result = await query(
    `INSERT INTO counters (business_id, name, code, is_active) VALUES (?, ?, ?, ?)`,
    [
      businessId,
      String(body.name).trim().slice(0, 80),
      optionalString(body.code, 10),
      booleanFlag(body.is_active, true) ? 1 : 0
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'COUNTER_CREATED',
    entityType: 'counter',
    entityId: result.insertId,
    description: `Loket ${body.name} dibuat`,
    ipAddress: req.ip
  });

  const rows = await query('SELECT * FROM counters WHERE id = ?', [result.insertId]);
  realtimeService.emitBusinessUpdate(businessId, { action: 'COUNTER_CREATED' });
  return created(res, { ...rows[0], is_active: Boolean(rows[0].is_active) }, 'Loket berhasil dibuat');
}

async function updateCounter(req, res) {
  const id = Number(req.params.id);
  const existing = await query('SELECT * FROM counters WHERE id = ?', [id]);
  if (existing.length === 0) throw new ApiError(404, 'Loket tidak ditemukan');
  const counter = existing[0];
  const businessId = ensureBusinessAccess(req.user, counter.business_id);
  const body = req.body || {};

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 80) : counter.name;
  if (!name) throw new ApiError(422, 'Nama loket wajib diisi');

  await query(
    `UPDATE counters SET name = ?, code = ?, is_active = ? WHERE id = ? AND business_id = ?`,
    [
      name,
      body.code !== undefined ? optionalString(body.code, 10) : counter.code,
      body.is_active !== undefined ? (booleanFlag(body.is_active, true) ? 1 : 0) : counter.is_active,
      id,
      businessId
    ]
  );

  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'COUNTER_UPDATED',
    entityType: 'counter',
    entityId: id,
    description: `Loket ${name} diperbarui`,
    ipAddress: req.ip
  });

  const rows = await query('SELECT * FROM counters WHERE id = ?', [id]);
  realtimeService.emitBusinessUpdate(businessId, { action: 'COUNTER_UPDATED' });
  return success(res, { ...rows[0], is_active: Boolean(rows[0].is_active) }, 'Loket diperbarui');
}

async function deleteCounter(req, res) {
  const id = Number(req.params.id);
  const existing = await query('SELECT * FROM counters WHERE id = ?', [id]);
  if (existing.length === 0) throw new ApiError(404, 'Loket tidak ditemukan');
  const counter = existing[0];
  const businessId = ensureBusinessAccess(req.user, counter.business_id);

  const [queueRows, userRows] = await Promise.all([
    query('SELECT COUNT(*) AS total FROM queues WHERE counter_id = ?', [id]),
    query('SELECT COUNT(*) AS total FROM users WHERE counter_id = ?', [id])
  ]);
  const referenced =
    (Number(queueRows[0]?.total) || 0) > 0 || (Number(userRows[0]?.total) || 0) > 0;

  if (referenced) {
    await query('UPDATE counters SET is_active = 0 WHERE id = ? AND business_id = ?', [id, businessId]);
    await logActivity({
      businessId,
      userId: req.user.id,
      action: 'COUNTER_DEACTIVATED',
      entityType: 'counter',
      entityId: id,
      description: `Loket ${counter.name} dinonaktifkan`,
      ipAddress: req.ip
    });
    realtimeService.emitBusinessUpdate(businessId, { action: 'COUNTER_DEACTIVATED' });
    return success(res, { id, soft_deleted: true }, 'Loket dinonaktifkan karena masih memiliki data terkait');
  }

  await query('DELETE FROM counters WHERE id = ? AND business_id = ?', [id, businessId]);
  await logActivity({
    businessId,
    userId: req.user.id,
    action: 'COUNTER_DELETED',
    entityType: 'counter',
    entityId: id,
    description: `Loket ${counter.name} dihapus`,
    ipAddress: req.ip
  });
  realtimeService.emitBusinessUpdate(businessId, { action: 'COUNTER_DELETED' });
  return success(res, { id, soft_deleted: false }, 'Loket dihapus');
}

module.exports = { listCounters, createCounter, updateCounter, deleteCounter };
