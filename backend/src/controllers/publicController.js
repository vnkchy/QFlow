const { query } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { success } = require('../utils/response');
const queueService = require('../services/queueService');
const estimateService = require('../services/estimateService');
const reviewService = require('../services/reviewService');
const { getOpenStatus } = require('../services/operationalStatus');
const { dateInTimezone } = require('../utils/time');

function publicBusinessFields(row, hours, now, queuesToday = 0) {
  const status = getOpenStatus(row, hours, now);
  const dailyLimit = Number(row.daily_queue_limit) || 0;
  const remaining = dailyLimit > 0 ? Math.max(0, dailyLimit - queuesToday) : null;
  return {
    ...row,
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    daily_queue_limit: dailyLimit > 0 ? dailyLimit : null,
    require_qr_scan: Boolean(row.require_qr_scan),
    require_location_validation: Boolean(row.require_location_validation),
    location_radius_m: Number(row.location_radius_m) || 100,
    is_temporarily_closed: Boolean(row.is_temporarily_closed),
    is_open: status.is_open,
    status: status.status,
    status_label: status.status_label,
    status_reason: status.status_reason,
    status_message: status.status_message,
    today_open_time: status.open_time,
    today_close_time: status.close_time,
    remaining_today: remaining,
    quota_reached: dailyLimit > 0 && queuesToday >= dailyLimit
  };
}

async function loadHoursMap(rows) {
  const map = new Map();
  if (rows.length === 0) return map;
  const ids = rows.map((row) => Number(row.id));
  const hoursRows = await query(
    `SELECT business_id, day_of_week, open_time, close_time, is_closed
       FROM operating_hours
      WHERE business_id IN (${ids.map(() => '?').join(',')})
      ORDER BY business_id ASC, day_of_week ASC`,
    ids
  );
  for (const item of hoursRows) {
    const key = Number(item.business_id);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

async function listBusinesses(req, res) {
  await reviewService.ensureReviewsTable();
  const rows = await query(
    `SELECT b.id, b.name, b.slug, b.logo_url, b.address, b.phone, b.description, b.timezone,
            b.open_time, b.close_time, b.is_temporarily_closed, b.latitude, b.longitude,
            b.google_maps_url, b.daily_queue_limit, b.require_qr_scan,
            b.require_location_validation, b.location_radius_m,
            (SELECT COUNT(*) FROM services s WHERE s.business_id = b.id AND s.is_active = 1) AS service_count,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.business_id = b.id AND r.is_visible = 1) AS rating_avg,
            (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.is_visible = 1) AS rating_count
       FROM businesses b
      WHERE b.is_active = 1
      ORDER BY b.name ASC`
  );
  if (rows.length === 0) return success(res, [], 'Daftar usaha aktif');

  const now = new Date();
  const hoursMap = await loadHoursMap(rows);
  const pairs = rows.map((row) => [Number(row.id), dateInTimezone(now, row.timezone || env.timezone)]);
  const countRows = await query(
    `SELECT business_id, queue_date, COUNT(*) AS total
       FROM queues
      WHERE (business_id, queue_date) IN (${pairs.map(() => '(?, ?)').join(', ')})
      GROUP BY business_id, queue_date`,
    pairs.flat()
  );
  const countMap = new Map();
  for (const item of countRows) {
    countMap.set(`${Number(item.business_id)}:${String(item.queue_date).slice(0, 10)}`, Number(item.total) || 0);
  }

  return success(
    res,
    rows.map((row) => {
      const today = dateInTimezone(now, row.timezone || env.timezone);
      const queuesToday = countMap.get(`${Number(row.id)}:${today}`) || 0;
      return {
        ...publicBusinessFields(row, hoursMap.get(Number(row.id)) || [], now, queuesToday),
        rating_avg: row.rating_avg === null ? 0 : Number(row.rating_avg),
        rating_count: Number(row.rating_count) || 0
      };
    }),
    'Daftar usaha aktif'
  );
}

async function getBusiness(req, res) {
  await reviewService.ensureReviewsTable();
  const id = Number(req.params.id);
  const rows = await query(
    `SELECT id, name, slug, logo_url, address, phone, description, timezone,
            open_time, close_time, is_temporarily_closed, latitude, longitude,
            google_maps_url, daily_queue_limit, require_qr_scan,
            require_location_validation, location_radius_m
       FROM businesses WHERE id = ? AND is_active = 1 LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');

  const now = new Date();
  const today = dateInTimezone(now, rows[0].timezone || env.timezone);
  const [services, hours, counters, reviewRows, todayRows] = await Promise.all([
    query(
      `SELECT id, name, description, price, estimated_duration, prefix
         FROM services WHERE business_id = ? AND is_active = 1 ORDER BY name ASC`,
      [id]
    ),
    query(
      `SELECT day_of_week, open_time, close_time, is_closed
         FROM operating_hours WHERE business_id = ? ORDER BY day_of_week ASC`,
      [id]
    ),
    query(
      `SELECT COUNT(*) AS total FROM counters WHERE business_id = ? AND is_active = 1`,
      [id]
    ),
    query(
      `SELECT COUNT(*) AS total, ROUND(AVG(rating), 1) AS average
         FROM reviews WHERE business_id = ? AND is_visible = 1`,
      [id]
    ),
    query(
      `SELECT COUNT(*) AS total FROM queues WHERE business_id = ? AND queue_date = ?`,
      [id, today]
    )
  ]);

  const queuesToday = Number(todayRows[0]?.total) || 0;
  return success(res, {
    ...publicBusinessFields(rows[0], hours, now, queuesToday),
    rating_avg: reviewRows[0]?.average === null || reviewRows[0]?.average === undefined
      ? 0
      : Number(reviewRows[0].average),
    rating_count: Number(reviewRows[0]?.total) || 0,
    services,
    operating_hours: hours.map((item) => ({ ...item, is_closed: Boolean(item.is_closed) })),
    active_counters: Number(counters[0]?.total) || 0
  }, 'Detail usaha');
}

async function getServices(req, res) {
  const id = Number(req.params.id);
  const business = await query('SELECT id, name, timezone FROM businesses WHERE id = ? AND is_active = 1', [id]);
  if (business.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');

  const services = await query(
    `SELECT id, name, description, price, estimated_duration, prefix
       FROM services WHERE business_id = ? AND is_active = 1 ORDER BY name ASC`,
    [id]
  );

  const today = dateInTimezone(new Date(), business[0].timezone || env.timezone);
  const [avgMap, counterCount] = await Promise.all([
    estimateService.getServiceAverages(id),
    estimateService.getActiveCounterCount(id)
  ]);

  const items = [];
  for (const service of services) {
    const waitingRows = await query(
      `SELECT COUNT(*) AS total FROM queues
        WHERE business_id = ? AND service_id = ? AND queue_date = ? AND status = 'WAITING'`,
      [id, service.id, today]
    );
    const waiting = Number(waitingRows[0]?.total) || 0;
    const avg = avgMap.get(Number(service.id));
    const hasHistory = avg && avg.samples >= 3 && avg.avgMinutes > 0;
    const base = hasHistory ? avg.avgMinutes : Number(service.estimated_duration) || 15;
    items.push({
      ...service,
      waiting_count: waiting,
      estimated_wait_minutes: Math.ceil((base * waiting) / counterCount),
      estimation_source: hasHistory ? 'history' : 'default'
    });
  }

  return success(res, { business: business[0], date: today, services: items }, 'Layanan usaha');
}

async function getEstimate(req, res) {
  const id = Number(req.params.id);
  const business = await query('SELECT id, timezone FROM businesses WHERE id = ? AND is_active = 1', [id]);
  if (business.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  const serviceId = Number(req.query.service_id);
  if (!serviceId) throw new ApiError(422, 'service_id wajib ditentukan');

  const services = await query(
    'SELECT * FROM services WHERE id = ? AND business_id = ? AND is_active = 1',
    [serviceId, id]
  );
  if (services.length === 0) throw new ApiError(404, 'Layanan tidak ditemukan');

  const today = dateInTimezone(new Date(), business[0].timezone || env.timezone);
  const estimate = await estimateService.estimateForService(id, services[0], today);
  return success(res, { business_id: id, service_id: serviceId, queue_date: today, ...estimate }, 'Estimasi waktu tunggu');
}

async function getQueueStatus(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(422, 'ID antrean tidak valid');
  const data = await queueService.getPublicQueueStatus(id);
  return success(res, data, 'Status antrean');
}

module.exports = {
  listBusinesses,
  getBusiness,
  getServices,
  getEstimate,
  getQueueStatus
};
