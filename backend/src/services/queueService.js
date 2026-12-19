const { query, withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { dateInTimezone } = require('../utils/time');
const { logActivity } = require('../utils/activity');
const reviewService = require('./reviewService');
const realtimeService = require('./realtimeService');
const { notifyQueueCalled } = require('./pushService');
const {
  getOpenStatus,
  parseOptionalCoordinate,
  extractQrToken,
  tokensMatch,
  distanceMeters
} = require('./operationalStatus');
const {
  estimateForQueue,
  estimateForService,
  decorateQueues
} = require('./estimateService');

const STATUSES = ['WAITING', 'CALLED', 'SERVING', 'SKIPPED', 'COMPLETED', 'CANCELLED'];

const QUEUE_SELECT = `
  SELECT q.*,
         s.name AS service_name,
         s.prefix AS service_prefix,
         s.price AS service_price,
         s.estimated_duration AS estimated_duration,
         c.name AS counter_name,
         c.code AS counter_code,
         h.name AS handled_by_name,
         cu.name AS customer_user_name,
         cu.email AS customer_email,
         b.name AS business_name
    FROM queues q
    JOIN services s ON s.id = q.service_id
    JOIN businesses b ON b.id = q.business_id
    LEFT JOIN counters c ON c.id = q.counter_id
    LEFT JOIN users h ON h.id = q.handled_by
    LEFT JOIN users cu ON cu.id = q.customer_id
`;

function parseSqlDate(value) {
  if (!value) return null;
  return new Date(String(value).replace(' ', 'T'));
}

function serializeQueue(row) {
  if (!row) return null;
  const expires = parseSqlDate(row.call_expires_at);
  const isCallExpired = expires ? Date.now() > expires.getTime() : false;
  return {
    ...row,
    is_call_expired: isCallExpired,
    can_recall:
      row.status === 'CALLED' && Number(row.recall_count) === 0 && Number(row.requeue_count) === 0,
    can_requeue: row.status === 'SKIPPED' && Number(row.requeue_count) === 0,
    can_start: row.status === 'CALLED',
    can_complete: row.status === 'SERVING',
    can_skip: row.status === 'CALLED',
    can_cancel: ['WAITING', 'CALLED', 'SKIPPED'].includes(row.status)
  };
}

function ensureViewAccess(user, queue) {
  if (!user) throw new ApiError(401, 'Silakan login terlebih dahulu');
  if (user.role === 'SUPER_ADMIN') return;
  if (user.role === 'CUSTOMER') {
    if (Number(queue.customer_id) !== Number(user.id)) {
      throw new ApiError(403, 'Anda tidak memiliki akses ke antrean ini');
    }
    return;
  }
  if (Number(queue.business_id) !== Number(user.business_id)) {
    throw new ApiError(403, 'Anda tidak memiliki akses ke data usaha ini');
  }
}

function ensureActionAccess(user, queue) {
  if (!['SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'].includes(user.role)) {
    throw new ApiError(403, 'Hanya petugas atau admin yang dapat melakukan aksi ini');
  }
  if (user.role !== 'SUPER_ADMIN' && Number(user.business_id) !== Number(queue.business_id)) {
    throw new ApiError(403, 'Anda tidak memiliki akses ke data usaha ini');
  }
}

async function getBusiness(businessId, conn = null) {
  const executor = conn || { query };
  const sql = 'SELECT * FROM businesses WHERE id = ? LIMIT 1';
  const rows = conn
    ? (await conn.query(sql, [businessId]))[0]
    : await query(sql, [businessId]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  return rows[0];
}

async function getRawQueue(queueId, conn = null) {
  const sql = `${QUEUE_SELECT} WHERE q.id = ? LIMIT 1`;
  const rows = conn
    ? (await conn.query(sql, [queueId]))[0]
    : await query(sql, [queueId]);
  return rows[0] || null;
}

async function getQueueDetail(queueId, user) {
  const row = await getRawQueue(queueId);
  if (!row) throw new ApiError(404, 'Antrean tidak ditemukan');
  ensureViewAccess(user, row);

  const histories = await query(
    `SELECT h.*, u.name AS performed_by_name
       FROM queue_histories h
       LEFT JOIN users u ON u.id = h.performed_by
      WHERE h.queue_id = ?
      ORDER BY h.created_at ASC, h.id ASC`,
    [queueId]
  );

  const estimate = await estimateForQueue(
    row.business_id,
    row,
    { id: row.service_id, estimated_duration: row.estimated_duration }
  );
  const review = await reviewService.getReviewForQueue(queueId);

  return {
    ...serializeQueue(row),
    ...(row.status === 'WAITING'
      ? estimate
      : { position: 0, estimated_wait_minutes: 0, ahead_count: 0 }),
    histories,
    review
  };
}

async function getPublicQueueStatus(queueId) {
  const row = await getRawQueue(queueId);
  if (!row) throw new ApiError(404, 'Antrean tidak ditemukan');
  const estimate = await estimateForQueue(
    row.business_id,
    row,
    { id: row.service_id, estimated_duration: row.estimated_duration }
  );
  return {
    id: row.id,
    queue_code: row.queue_code,
    queue_number: row.queue_number,
    queue_date: row.queue_date,
    status: row.status,
    service: { id: row.service_id, name: row.service_name, price: row.service_price },
    business: { id: row.business_id },
    counter_name: row.counter_name,
    created_at: row.created_at,
    called_at: row.called_at,
    call_expires_at: row.call_expires_at,
    serving_at: row.serving_at,
    completed_at: row.completed_at,
    cancelled_at: row.cancelled_at,
    is_call_expired: serializeQueue(row).is_call_expired,
    position: row.status === 'WAITING' ? estimate.position : 0,
    estimated_wait_minutes: row.status === 'WAITING' ? estimate.estimated_wait_minutes : 0
  };
}

async function listQueues(user, params = {}) {
  const conditions = [];
  const values = [];

  if (user.role === 'CUSTOMER') {
    conditions.push('q.customer_id = ?');
    values.push(user.id);
    if (params.business_id) {
      conditions.push('q.business_id = ?');
      values.push(Number(params.business_id));
    }
  } else {
    const businessId = user.role === 'SUPER_ADMIN' ? Number(params.business_id || 0) : user.business_id;
    if (!businessId) throw new ApiError(400, 'business_id wajib ditentukan');
    conditions.push('q.business_id = ?');
    values.push(businessId);
  }

  let dateFilter = params.date || null;
  if (!dateFilter && !params.all && user.role !== 'CUSTOMER') {
    const businessId = user.role === 'SUPER_ADMIN' ? Number(params.business_id) : user.business_id;
    const business = await getBusiness(businessId);
    dateFilter = dateInTimezone(new Date(), business.timezone || env.timezone);
  }
  if (dateFilter) {
    conditions.push('q.queue_date = ?');
    values.push(dateFilter);
  }
  if (params.from) {
    conditions.push('q.queue_date >= ?');
    values.push(params.from);
  }
  if (params.to) {
    conditions.push('q.queue_date <= ?');
    values.push(params.to);
  }

  if (params.status) {
    const requested = String(params.status)
      .split(',')
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean);
    const invalid = requested.filter((item) => !STATUSES.includes(item));
    if (invalid.length > 0) throw new ApiError(422, `Status tidak valid: ${invalid.join(', ')}`);
    if (requested.length > 0) {
      conditions.push(`q.status IN (${requested.map(() => '?').join(',')})`);
      values.push(...requested);
    }
  }

  if (params.service_id) {
    conditions.push('q.service_id = ?');
    values.push(Number(params.service_id));
  }
  if (params.counter_id) {
    conditions.push('q.counter_id = ?');
    values.push(Number(params.counter_id));
  }
  if (params.search) {
    const term = `%${String(params.search).trim()}%`;
    conditions.push('(q.queue_code LIKE ? OR q.customer_name LIKE ? OR cu.name LIKE ?)');
    values.push(term, term, term);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.limit, 10) || 25));
  const offset = (page - 1) * limit;
  const order = String(params.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const countRows = await query(
    `SELECT COUNT(*) AS total
       FROM queues q
       JOIN services s ON s.id = q.service_id
       LEFT JOIN users cu ON cu.id = q.customer_id
       ${where}`,
    values
  );
  const total = Number(countRows[0]?.total) || 0;

  const rows = await query(
    `${QUEUE_SELECT}
     ${where}
     ORDER BY q.created_at ${order}, q.id ${order}
     LIMIT ? OFFSET ?`,
    [...values, limit, offset]
  );

  const decorated = await decorateQueues(
    rows,
    user.role === 'CUSTOMER' && !params.business_id ? null : rows[0]?.business_id || null
  );
  return {
    items: decorated.map(serializeQueue),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) }
  };
}

async function createQueue(user, payload = {}) {
  const isCustomer = user.role === 'CUSTOMER';
  const now = new Date();
  let businessId;
  if (isCustomer) {
    businessId = Number(payload.business_id);
    if (!businessId) throw new ApiError(422, 'business_id wajib diisi');
  } else if (user.role === 'SUPER_ADMIN') {
    businessId = Number(payload.business_id);
    if (!businessId) throw new ApiError(422, 'business_id wajib diisi');
  } else {
    businessId = Number(user.business_id);
  }

  const serviceId = Number(payload.service_id);
  if (!serviceId) throw new ApiError(422, 'service_id wajib diisi');

  const result = await withTransaction(async (conn) => {
    const [businessRows] = await conn.query(
      'SELECT * FROM businesses WHERE id = ? AND is_active = 1 LIMIT 1 FOR UPDATE',
      [businessId]
    );
    if (businessRows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan atau tidak aktif');
    const business = businessRows[0];
    const [hourRows] = await conn.query(
      'SELECT * FROM operating_hours WHERE business_id = ?',
      [businessId]
    );
    const status = getOpenStatus(business, hourRows, now);
    if (!status.is_open) {
      throw new ApiError(409, status.status_message || 'Usaha sedang tutup');
    }

    const [serviceRows] = await conn.query(
      'SELECT * FROM services WHERE id = ? AND business_id = ? AND is_active = 1 LIMIT 1 FOR UPDATE',
      [serviceId, businessId]
    );
    if (serviceRows.length === 0) {
      throw new ApiError(404, 'Layanan tidak ditemukan atau sedang nonaktif');
    }
    const service = serviceRows[0];

    const queueDate = dateInTimezone(now, business.timezone || env.timezone);
    const dailyLimit = Number(business.daily_queue_limit) || 0;
    if (dailyLimit > 0) {
      const [quotaRows] = await conn.query(
        `SELECT COUNT(*) AS total FROM queues
          WHERE business_id = ? AND queue_date = ?`,
        [businessId, queueDate]
      );
      if (Number(quotaRows[0]?.total) >= dailyLimit) {
        throw new ApiError(
          409,
          `Batas antrean harian usaha (${dailyLimit}) sudah tercapai. Silakan coba lagi besok.`
        );
      }
    }

    if (isCustomer) {
      const [existing] = await conn.query(
        `SELECT id, queue_code FROM queues
          WHERE customer_id = ?
            AND business_id = ?
            AND service_id = ?
            AND queue_date = ?
            AND status IN ('WAITING','CALLED','SERVING')
          LIMIT 1`,
        [user.id, businessId, serviceId, queueDate]
      );
      if (existing.length > 0) {
        throw new ApiError(
          409,
          `Anda masih memiliki antrean aktif (${existing[0].queue_code}) untuk layanan ini`
        );
      }
    }

    let qrVerified = 0;
    if (isCustomer && Number(business.require_qr_scan) === 1) {
      const suppliedToken = extractQrToken(payload.qr_payload || payload.qr_token, businessId);
      if (!suppliedToken) {
        throw new ApiError(422, 'Scan QR usaha terlebih dahulu sebelum mengambil antrean');
      }
      if (!business.qr_token) {
        throw new ApiError(409, 'QR usaha belum dibuat oleh admin');
      }
      if (!tokensMatch(business.qr_token, suppliedToken)) {
        throw new ApiError(422, 'QR usaha tidak valid');
      }
      qrVerified = 1;
    }

    let customerLatitude = null;
    let customerLongitude = null;
    let locationDistanceM = null;
    if (isCustomer && Number(business.require_location_validation) === 1) {
      customerLatitude = parseOptionalCoordinate(
        payload.customer_latitude ?? payload.latitude,
        'Latitude Anda',
        -90,
        90
      );
      customerLongitude = parseOptionalCoordinate(
        payload.customer_longitude ?? payload.longitude,
        'Longitude Anda',
        -180,
        180
      );
      if (customerLatitude === null || customerLongitude === null) {
        throw new ApiError(422, 'Lokasi Anda wajib diaktifkan untuk mengambil antrean');
      }
      if (business.latitude === null || business.longitude === null) {
        throw new ApiError(409, 'Lokasi usaha belum diatur oleh admin');
      }
      locationDistanceM = distanceMeters(
        customerLatitude,
        customerLongitude,
        Number(business.latitude),
        Number(business.longitude)
      );
      const radius = Number(business.location_radius_m) || 100;
      if (locationDistanceM > radius) {
        throw new ApiError(
          422,
          `Anda berada ${locationDistanceM} meter dari usaha. Maksimal ${radius} meter untuk mengambil antrean.`
        );
      }
    }

    await conn.query(
      `INSERT INTO queue_counters (business_id, service_id, queue_date, last_number)
       VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE last_number = last_number + 1`,
      [businessId, serviceId, queueDate]
    );

    const [counterRows] = await conn.query(
      `SELECT last_number FROM queue_counters
        WHERE business_id = ? AND service_id = ? AND queue_date = ?
        FOR UPDATE`,
      [businessId, serviceId, queueDate]
    );
    const queueNumber = Number(counterRows[0].last_number);
    const prefix = String(service.prefix || 'A').toUpperCase().slice(0, 5);
    const queueCode = `${prefix}-${String(queueNumber).padStart(3, '0')}`;

    const customerName = isCustomer
      ? user.name
      : payload.customer_name
        ? String(payload.customer_name).trim().slice(0, 120)
        : null;
    const customerPhone = isCustomer
      ? user.phone
      : payload.customer_phone
        ? String(payload.customer_phone).trim().slice(0, 30)
        : null;
    let customerId = null;
    if (isCustomer) {
      customerId = user.id;
    } else if (payload.customer_id) {
      const requestedCustomerId = Number(payload.customer_id);
      if (!Number.isInteger(requestedCustomerId) || requestedCustomerId <= 0) {
        throw new ApiError(422, 'customer_id tidak valid');
      }
      const [customerRows] = await conn.query(
        "SELECT id FROM users WHERE id = ? AND role = 'CUSTOMER' AND is_active = 1 LIMIT 1",
        [requestedCustomerId]
      );
      if (customerRows.length === 0) {
        throw new ApiError(404, 'Akun pelanggan tidak ditemukan atau nonaktif');
      }
      customerId = requestedCustomerId;
    }

    const [insertResult] = await conn.query(
      `INSERT INTO queues
        (business_id, service_id, customer_id, created_by, queue_number, queue_code,
         queue_date, status, customer_name, customer_phone, notes,
         customer_latitude, customer_longitude, location_distance_m, qr_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'WAITING', ?, ?, ?, ?, ?, ?, ?)`,
      [
        businessId,
        serviceId,
        customerId,
        user.id,
        queueNumber,
        queueCode,
        queueDate,
        customerName,
        customerPhone,
        payload.notes ? String(payload.notes).trim().slice(0, 255) : null,
        customerLatitude,
        customerLongitude,
        locationDistanceM,
        qrVerified
      ]
    );

    const queueId = insertResult.insertId;
    await conn.query(
      `INSERT INTO queue_histories
        (queue_id, business_id, from_status, to_status, action, performed_by, notes)
       VALUES (?, ?, NULL, 'WAITING', 'CREATED', ?, ?)`,
      [queueId, businessId, user.id, `Antrean ${queueCode} dibuat`]
    );

    return {
      queueId,
      businessId,
      queueCode,
      customerId,
      queueDate,
      hasDailyLimit: dailyLimit > 0
    };
  });

  await logActivity({
    businessId: result.businessId,
    userId: user.id,
    action: 'QUEUE_CREATED',
    entityType: 'queue',
    entityId: result.queueId,
    description: `Antrean ${result.queueCode} dibuat`,
    ipAddress: payload.ip_address || null
  });
  realtimeService.emitQueueUpdate({
    businessId: result.businessId,
    queueId: result.queueId,
    customerId: result.customerId,
    action: 'CREATED',
    status: 'WAITING'
  });
  if (result.hasDailyLimit) {
    realtimeService.emitBusinessUpdate(result.businessId, { action: 'QUOTA_UPDATED' });
  }

  return getQueueDetail(result.queueId, user);
}

async function loadQueueForUpdate(conn, queueId) {
  const [rows] = await conn.query(`${QUEUE_SELECT} WHERE q.id = ? LIMIT 1 FOR UPDATE`, [queueId]);
  if (rows.length === 0) throw new ApiError(404, 'Antrean tidak ditemukan');
  return rows[0];
}

async function resolveCounter(conn, user, businessId, requestedCounterId) {
  let counterId = requestedCounterId ? Number(requestedCounterId) : null;
  if (user.role === 'STAFF') {
    if (!user.counter_id) {
      throw new ApiError(409, 'Anda belum ditugaskan ke loket. Hubungi admin usaha.');
    }
    counterId = Number(user.counter_id);
  }
  if (!counterId) return null;

  const [rows] = await conn.query(
    'SELECT * FROM counters WHERE id = ? AND business_id = ? AND is_active = 1 LIMIT 1',
    [counterId, businessId]
  );
  if (rows.length === 0) throw new ApiError(404, 'Loket tidak ditemukan atau nonaktif');
  return rows[0];
}

async function assertCounterFree(conn, counterId, queueDate, excludeQueueId = null) {
  if (!counterId) return;
  const [rows] = await conn.query(
    `SELECT id, queue_code FROM queues
      WHERE counter_id = ?
        AND queue_date = ?
        AND status IN ('CALLED','SERVING')
        AND (? IS NULL OR id <> ?)
      LIMIT 1 FOR UPDATE`,
    [counterId, queueDate, excludeQueueId, excludeQueueId]
  );
  if (rows.length > 0) {
    throw new ApiError(
      409,
      `Loket masih memiliki antrean aktif (${rows[0].queue_code}). Selesaikan atau lewati terlebih dahulu.`
    );
  }
}

function assertStaffOwnsQueue(user, queue) {
  if (user.role === 'STAFF' && Number(queue.counter_id) !== Number(user.counter_id)) {
    throw new ApiError(409, 'Antrean ini sedang ditangani oleh loket lain');
  }
}

async function addHistory(conn, { queueId, businessId, fromStatus, toStatus, action, performedBy, notes }) {
  await conn.query(
    `INSERT INTO queue_histories
      (queue_id, business_id, from_status, to_status, action, performed_by, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [queueId, businessId, fromStatus, toStatus, action, performedBy, notes || null]
  );
}

async function performAction(queueId, user, actionName, handler) {
  const outcome = await withTransaction(async (conn) => {
    const queue = await loadQueueForUpdate(conn, queueId);
    ensureActionAccess(user, queue);
    const result = await handler(conn, queue);
    return {
      ...result,
      businessId: result.businessId || queue.business_id,
      customerId: queue.customer_id == null ? null : Number(queue.customer_id),
      notifyCall: Boolean(result.notifyCall)
    };
  });

  await logActivity({
    businessId: outcome.businessId,
    userId: user.id,
    action: `QUEUE_${actionName}`,
    entityType: 'queue',
    entityId: queueId,
    description: outcome.description
  });

  const detail = await getQueueDetail(queueId, user);
  realtimeService.emitQueueUpdate({
    businessId: outcome.businessId,
    queueId,
    customerId: outcome.customerId,
    action: actionName,
    status: detail.status
  });
  if (outcome.notifyCall) notifyQueueCalled(detail);
  return detail;
}

async function callQueue(queueId, user, options = {}) {
  return performAction(queueId, user, 'CALLED', async (conn, queue) => {
    if (queue.status !== 'WAITING') {
      throw new ApiError(409, `Antrean ${queue.queue_code} tidak dapat dipanggil (status ${queue.status})`);
    }
    const counter = await resolveCounter(conn, user, queue.business_id, options.counter_id);
    await assertCounterFree(conn, counter?.id || null, queue.queue_date);
    const counterId = counter?.id || queue.counter_id || null;

    await conn.query(
      `UPDATE queues
          SET status = 'CALLED',
              counter_id = ?,
              handled_by = ?,
              called_at = NOW(),
              call_expires_at = DATE_ADD(NOW(), INTERVAL ? SECOND),
              updated_at = NOW()
        WHERE id = ?`,
      [counterId, user.id, env.queue.callTimeoutSeconds, queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: queue.status,
      toStatus: 'CALLED',
      action: 'CALLED',
      performedBy: user.id,
      notes: `Antrean ${queue.queue_code} dipanggil`
    });
    return {
      businessId: queue.business_id,
      notifyCall: true,
      description: `Antrean ${queue.queue_code} dipanggil`
    };
  });
}

async function recallQueue(queueId, user) {
  return performAction(queueId, user, 'RECALLED', async (conn, queue) => {
    if (queue.status !== 'CALLED') {
      throw new ApiError(409, 'Hanya antrean berstatus CALLED yang dapat dipanggil ulang');
    }
    if (Number(queue.recall_count) >= 1 || Number(queue.requeue_count) >= 1) {
      throw new ApiError(409, 'Pemanggilan ulang hanya dapat dilakukan satu kali');
    }
    assertStaffOwnsQueue(user, queue);
    await conn.query(
      `UPDATE queues
          SET recall_count = recall_count + 1,
              recall_at = NOW(),
              call_expires_at = DATE_ADD(NOW(), INTERVAL ? SECOND),
              updated_at = NOW()
        WHERE id = ?`,
      [env.queue.recallTimeoutSeconds, queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: 'CALLED',
      toStatus: 'CALLED',
      action: 'RECALLED',
      performedBy: user.id,
      notes: 'Pemanggilan ulang pertama'
    });
    return {
      businessId: queue.business_id,
      notifyCall: true,
      description: `Antrean ${queue.queue_code} dipanggil ulang`
    };
  });
}

async function startQueue(queueId, user) {
  return performAction(queueId, user, 'STARTED', async (conn, queue) => {
    if (queue.status !== 'CALLED') {
      throw new ApiError(409, 'Pelayanan hanya dapat dimulai dari status CALLED');
    }
    assertStaffOwnsQueue(user, queue);
    await conn.query(
      `UPDATE queues
          SET status = 'SERVING', serving_at = NOW(), call_expires_at = NULL, updated_at = NOW()
        WHERE id = ?`,
      [queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: 'CALLED',
      toStatus: 'SERVING',
      action: 'STARTED',
      performedBy: user.id,
      notes: 'Pelayanan dimulai'
    });
    return {
      businessId: queue.business_id,
      description: `Pelayanan antrean ${queue.queue_code} dimulai`
    };
  });
}

async function completeQueue(queueId, user) {
  return performAction(queueId, user, 'COMPLETED', async (conn, queue) => {
    if (queue.status !== 'SERVING') {
      throw new ApiError(409, 'Antrean harus dalam status SERVING sebelum diselesaikan');
    }
    assertStaffOwnsQueue(user, queue);
    await conn.query(
      `UPDATE queues
          SET status = 'COMPLETED', completed_at = NOW(), call_expires_at = NULL, updated_at = NOW()
        WHERE id = ?`,
      [queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: 'SERVING',
      toStatus: 'COMPLETED',
      action: 'COMPLETED',
      performedBy: user.id,
      notes: 'Pelayanan selesai'
    });
    return {
      businessId: queue.business_id,
      description: `Pelayanan antrean ${queue.queue_code} selesai`
    };
  });
}

async function skipQueue(queueId, user) {
  return performAction(queueId, user, 'SKIPPED', async (conn, queue) => {
    if (queue.status !== 'CALLED') {
      throw new ApiError(409, 'Hanya antrean berstatus CALLED yang dapat dilewati');
    }
    assertStaffOwnsQueue(user, queue);

    if (Number(queue.requeue_count) >= 1) {
      await conn.query(
        `UPDATE queues
            SET status = 'CANCELLED', cancelled_at = NOW(), call_expires_at = NULL, updated_at = NOW()
          WHERE id = ?`,
        [queueId]
      );
      await addHistory(conn, {
        queueId,
        businessId: queue.business_id,
        fromStatus: 'CALLED',
        toStatus: 'CANCELLED',
        action: 'SKIPPED_AFTER_REQUEUE',
        performedBy: user.id,
        notes: 'Tidak hadir setelah pemanggilan antrean terlewat'
      });
      return {
        businessId: queue.business_id,
        description: `Antrean ${queue.queue_code} dibatalkan setelah pemanggilan terlewat`
      };
    }

    await conn.query(
      `UPDATE queues
          SET status = 'SKIPPED',
              skipped_at = NOW(),
              skip_count = skip_count + 1,
              call_expires_at = NULL,
              updated_at = NOW()
        WHERE id = ?`,
      [queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: 'CALLED',
      toStatus: 'SKIPPED',
      action: 'SKIPPED',
      performedBy: user.id,
      notes: 'Pelanggan tidak hadir, antrean dilewati'
    });
    return {
      businessId: queue.business_id,
      description: `Antrean ${queue.queue_code} dilewati`
    };
  });
}

async function requeueQueue(queueId, user, options = {}) {
  return performAction(queueId, user, 'REQUEUED', async (conn, queue) => {
    if (queue.status !== 'SKIPPED') {
      throw new ApiError(409, 'Hanya antrean berstatus SKIPPED yang dapat dipanggil kembali');
    }
    if (Number(queue.requeue_count) >= 1) {
      throw new ApiError(409, 'Antrean terlewat hanya dapat dipanggil satu kali');
    }
    const counter = await resolveCounter(conn, user, queue.business_id, options.counter_id);
    await assertCounterFree(conn, counter?.id || null, queue.queue_date);
    const counterId = counter?.id || queue.counter_id || null;

    await conn.query(
      `UPDATE queues
          SET status = 'CALLED',
              counter_id = ?,
              handled_by = ?,
              requeue_count = 1,
              recall_count = 0,
              recall_at = NULL,
              called_at = NOW(),
              call_expires_at = DATE_ADD(NOW(), INTERVAL ? SECOND),
              updated_at = NOW()
        WHERE id = ?`,
      [counterId, user.id, env.queue.callTimeoutSeconds, queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: 'SKIPPED',
      toStatus: 'CALLED',
      action: 'REQUEUED',
      performedBy: user.id,
      notes: 'Antrean terlewat dipanggil kembali'
    });
    return {
      businessId: queue.business_id,
      notifyCall: true,
      description: `Antrean terlewat ${queue.queue_code} dipanggil kembali`
    };
  });
}

async function cancelQueue(queueId, user, reason = null) {
  const outcome = await withTransaction(async (conn) => {
    const queue = await loadQueueForUpdate(conn, queueId);
    if (user.role === 'CUSTOMER') {
      ensureViewAccess(user, queue);
      if (!['WAITING', 'CALLED', 'SKIPPED'].includes(queue.status)) {
        throw new ApiError(409, 'Antrean ini tidak dapat dibatalkan');
      }
    } else {
      ensureActionAccess(user, queue);
      if (!['WAITING', 'CALLED', 'SKIPPED'].includes(queue.status)) {
        throw new ApiError(409, 'Antrean ini tidak dapat dibatalkan');
      }
    }

    await conn.query(
      `UPDATE queues
          SET status = 'CANCELLED', cancelled_at = NOW(), call_expires_at = NULL, updated_at = NOW()
        WHERE id = ?`,
      [queueId]
    );
    await addHistory(conn, {
      queueId,
      businessId: queue.business_id,
      fromStatus: queue.status,
      toStatus: 'CANCELLED',
      action: 'CANCELLED',
      performedBy: user.id,
      notes: reason ? String(reason).slice(0, 255) : 'Antrean dibatalkan'
    });
    return {
      businessId: queue.business_id,
      queueId: Number(queue.id),
      customerId: queue.customer_id == null ? null : Number(queue.customer_id),
      queueCode: queue.queue_code
    };
  });

  await logActivity({
    businessId: outcome.businessId,
    userId: user.id,
    action: 'QUEUE_CANCELLED',
    entityType: 'queue',
    entityId: queueId,
    description: `Antrean ${outcome.queueCode} dibatalkan`
  });

  const detail = await getQueueDetail(queueId, user);
  realtimeService.emitQueueUpdate({
    businessId: outcome.businessId,
    queueId,
    customerId: outcome.customerId,
    action: 'CANCELLED',
    status: detail.status
  });
  return detail;
}

async function callNext(user, options = {}) {
  if (!['SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'].includes(user.role)) {
    throw new ApiError(403, 'Hanya petugas atau admin yang dapat memanggil antrean');
  }
  const businessId =
    user.role === 'SUPER_ADMIN' ? Number(options.business_id) : Number(user.business_id);
  if (!businessId) throw new ApiError(400, 'business_id wajib ditentukan');

  const outcome = await withTransaction(async (conn) => {
    const [businessRows] = await conn.query(
      'SELECT * FROM businesses WHERE id = ? LIMIT 1',
      [businessId]
    );
    if (businessRows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
    const business = businessRows[0];

    const counter = await resolveCounter(conn, user, businessId, options.counter_id);
    if (user.role === 'STAFF' && !counter) {
      throw new ApiError(409, 'Anda belum ditugaskan ke loket');
    }

    const queueDate = dateInTimezone(new Date(), business.timezone || env.timezone);
    await assertCounterFree(conn, counter?.id || null, queueDate);

    let serviceFilter = '';
    const params = [businessId, queueDate];
    if (options.service_id) {
      const [serviceRows] = await conn.query(
        'SELECT id FROM services WHERE id = ? AND business_id = ? LIMIT 1',
        [Number(options.service_id), businessId]
      );
      if (serviceRows.length === 0) throw new ApiError(404, 'Layanan tidak ditemukan');
      serviceFilter = 'AND service_id = ?';
      params.push(Number(options.service_id));
    }

    const [rows] = await conn.query(
      `SELECT * FROM queues
        WHERE business_id = ?
          AND queue_date = ?
          AND status = 'WAITING'
          ${serviceFilter}
        ORDER BY created_at ASC, id ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED`,
      params
    );
    if (rows.length === 0) throw new ApiError(404, 'Tidak ada antrean yang menunggu');

    const queue = rows[0];
    await conn.query(
      `UPDATE queues
          SET status = 'CALLED',
              counter_id = ?,
              handled_by = ?,
              called_at = NOW(),
              call_expires_at = DATE_ADD(NOW(), INTERVAL ? SECOND),
              updated_at = NOW()
        WHERE id = ?`,
      [counter?.id || null, user.id, env.queue.callTimeoutSeconds, queue.id]
    );
    await addHistory(conn, {
      queueId: queue.id,
      businessId,
      fromStatus: 'WAITING',
      toStatus: 'CALLED',
      action: 'CALLED',
      performedBy: user.id,
      notes: `Antrean ${queue.queue_code} dipanggil`
    });
    return {
      queueId: queue.id,
      queueCode: queue.queue_code,
      businessId,
      customerId: queue.customer_id == null ? null : Number(queue.customer_id)
    };
  });

  await logActivity({
    businessId: outcome.businessId,
    userId: user.id,
    action: 'QUEUE_CALLED',
    entityType: 'queue',
    entityId: outcome.queueId,
    description: `Antrean ${outcome.queueCode} dipanggil`
  });

  const detail = await getQueueDetail(outcome.queueId, user);
  realtimeService.emitQueueUpdate({
    businessId: outcome.businessId,
    queueId: outcome.queueId,
    customerId: outcome.customerId,
    action: 'CALLED',
    status: detail.status
  });
  notifyQueueCalled(detail);
  return detail;
}

async function getServiceEstimate(businessId, serviceId) {
  const rows = await query(
    'SELECT * FROM services WHERE id = ? AND business_id = ? AND is_active = 1 LIMIT 1',
    [serviceId, businessId]
  );
  if (rows.length === 0) throw new ApiError(404, 'Layanan tidak ditemukan');
  const business = await getBusiness(businessId);
  const queueDate = dateInTimezone(new Date(), business.timezone || env.timezone);
  const estimate = await estimateForService(businessId, rows[0], queueDate);
  return { service_id: Number(serviceId), queue_date: queueDate, ...estimate };
}

module.exports = {
  STATUSES,
  serializeQueue,
  listQueues,
  createQueue,
  getQueueDetail,
  getPublicQueueStatus,
  callQueue,
  callNext,
  recallQueue,
  startQueue,
  completeQueue,
  skipQueue,
  requeueQueue,
  cancelQueue,
  getServiceEstimate
};
