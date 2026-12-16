const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { success } = require('../utils/response');
const queueService = require('../services/queueService');
const estimateService = require('../services/estimateService');
const reviewService = require('../services/reviewService');
const { dateInTimezone } = require('../utils/time');

async function listBusinesses(req, res) {
  await reviewService.ensureReviewsTable();
  const rows = await query(
    `SELECT b.id, b.name, b.slug, b.logo_url, b.address, b.phone, b.description, b.timezone,
            (SELECT COUNT(*) FROM services s WHERE s.business_id = b.id AND s.is_active = 1) AS service_count,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.business_id = b.id AND r.is_visible = 1) AS rating_avg,
            (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.is_visible = 1) AS rating_count
       FROM businesses b
      WHERE b.is_active = 1
      ORDER BY b.name ASC`
  );
  return success(
    res,
    rows.map((row) => ({
      ...row,
      rating_avg: row.rating_avg === null ? 0 : Number(row.rating_avg),
      rating_count: Number(row.rating_count) || 0
    })),
    'Daftar usaha aktif'
  );
}

async function getBusiness(req, res) {
  await reviewService.ensureReviewsTable();
  const id = Number(req.params.id);
  const rows = await query(
    `SELECT id, name, slug, logo_url, address, phone, description, timezone
       FROM businesses WHERE id = ? AND is_active = 1 LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');

  const [services, hours, counters, reviewRows] = await Promise.all([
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
    )
  ]);

  return success(res, {
    ...rows[0],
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

  const today = dateInTimezone(new Date(), business[0].timezone);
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

  const today = dateInTimezone(new Date(), business[0].timezone);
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
