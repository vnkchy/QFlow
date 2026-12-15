const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { dateInTimezone } = require('../utils/time');

function normalizeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

async function getBusiness(businessId) {
  const rows = await query('SELECT * FROM businesses WHERE id = ? LIMIT 1', [businessId]);
  if (rows.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');
  return rows[0];
}

function summarySelect(serviceFilter) {
  return `
    SELECT
      COUNT(*) AS total,
      SUM(status = 'WAITING') AS waiting,
      SUM(status = 'CALLED') AS called,
      SUM(status = 'SERVING') AS serving,
      SUM(status = 'SKIPPED') AS skipped,
      SUM(status = 'COMPLETED') AS completed,
      SUM(status = 'CANCELLED') AS cancelled,
      ROUND(AVG(CASE WHEN status = 'COMPLETED' AND serving_at IS NOT NULL AND completed_at IS NOT NULL
                     THEN TIMESTAMPDIFF(SECOND, serving_at, completed_at) / 60 END), 1) AS avg_service_minutes,
      ROUND(AVG(CASE WHEN called_at IS NOT NULL
                     THEN TIMESTAMPDIFF(SECOND, created_at, called_at) / 60 END), 1) AS avg_wait_minutes
    FROM queues
    WHERE business_id = ?
      AND queue_date BETWEEN ? AND ?
      ${serviceFilter}
  `;
}

function mapSummary(row) {
  return {
    total: normalizeNumber(row.total),
    waiting: normalizeNumber(row.waiting),
    called: normalizeNumber(row.called),
    serving: normalizeNumber(row.serving),
    skipped: normalizeNumber(row.skipped),
    completed: normalizeNumber(row.completed),
    cancelled: normalizeNumber(row.cancelled),
    avg_service_minutes: normalizeNumber(row.avg_service_minutes),
    avg_wait_minutes: normalizeNumber(row.avg_wait_minutes)
  };
}

async function buildReport(businessId, from, to, serviceId = null) {
  const serviceFilter = serviceId ? 'AND service_id = ?' : '';
  const params = [businessId, from, to];
  if (serviceId) params.push(serviceId);

  const [summaryRows, byService, byDay] = await Promise.all([
    query(summarySelect(serviceFilter), params),
    query(
      `SELECT s.id AS service_id, s.name AS service_name,
              COUNT(q.id) AS total,
              SUM(q.status = 'COMPLETED') AS completed,
              SUM(q.status = 'CANCELLED') AS cancelled,
              SUM(q.status = 'SKIPPED') AS skipped,
              ROUND(AVG(CASE WHEN q.status = 'COMPLETED' AND q.serving_at IS NOT NULL AND q.completed_at IS NOT NULL
                             THEN TIMESTAMPDIFF(SECOND, q.serving_at, q.completed_at) / 60 END), 1) AS avg_service_minutes
         FROM services s
         LEFT JOIN queues q
           ON q.service_id = s.id
          AND q.business_id = s.business_id
          AND q.queue_date BETWEEN ? AND ?
         WHERE s.business_id = ?
           ${serviceId ? 'AND s.id = ?' : ''}
         GROUP BY s.id, s.name
         ORDER BY total DESC, s.name ASC`,
      serviceId ? [from, to, businessId, serviceId] : [from, to, businessId]
    ),
    query(
      `SELECT queue_date,
              COUNT(*) AS total,
              SUM(status = 'COMPLETED') AS completed,
              SUM(status = 'CANCELLED') AS cancelled,
              SUM(status = 'SKIPPED') AS skipped
         FROM queues
        WHERE business_id = ?
          AND queue_date BETWEEN ? AND ?
          ${serviceFilter}
        GROUP BY queue_date
        ORDER BY queue_date ASC`,
      params
    )
  ]);

  return {
    range: { from, to },
    summary: mapSummary(summaryRows[0]),
    by_service: byService.map((row) => ({
      service_id: row.service_id,
      service_name: row.service_name,
      total: normalizeNumber(row.total),
      completed: normalizeNumber(row.completed),
      cancelled: normalizeNumber(row.cancelled),
      skipped: normalizeNumber(row.skipped),
      avg_service_minutes: normalizeNumber(row.avg_service_minutes)
    })),
    by_day: byDay.map((row) => ({
      date: row.queue_date,
      total: normalizeNumber(row.total),
      completed: normalizeNumber(row.completed),
      cancelled: normalizeNumber(row.cancelled),
      skipped: normalizeNumber(row.skipped)
    }))
  };
}

async function dailyReport(businessId, { from, to, service_id } = {}) {
  const business = await getBusiness(businessId);
  const today = dateInTimezone(new Date(), business.timezone);
  const start = from || today;
  const end = to || start;
  const serviceId = service_id ? Number(service_id) : null;
  return buildReport(businessId, start, end, serviceId);
}

async function monthlyReport(businessId, { month, service_id } = {}) {
  const business = await getBusiness(businessId);
  const currentMonth = dateInTimezone(new Date(), business.timezone).slice(0, 7);
  const selected = month || currentMonth;
  if (!/^\d{4}-\d{2}$/.test(selected)) {
    throw new ApiError(422, 'Format bulan harus YYYY-MM');
  }
  const [year, monthNumber] = selected.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const from = `${selected}-01`;
  const to = `${selected}-${String(lastDay).padStart(2, '0')}`;
  const serviceId = service_id ? Number(service_id) : null;
  const report = await buildReport(businessId, from, to, serviceId);
  return { month: selected, ...report };
}

async function serviceReport(businessId, { from, to } = {}) {
  const business = await getBusiness(businessId);
  const today = dateInTimezone(new Date(), business.timezone);
  const start = from || today;
  const end = to || start;
  const report = await buildReport(businessId, start, end, null);
  return {
    range: report.range,
    items: report.by_service
  };
}

async function dashboardStats(businessId) {
  const business = await getBusiness(businessId);
  const today = dateInTimezone(new Date(), business.timezone);

  const chartDates = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - offset);
    chartDates.push(date.toISOString().slice(0, 10));
  }

  const [summaryRows, chartRows, recent, counters, topServices] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS total,
         SUM(status = 'WAITING') AS waiting,
         SUM(status = 'CALLED') AS called,
         SUM(status = 'SERVING') AS serving,
         SUM(status = 'SKIPPED') AS skipped,
         SUM(status = 'COMPLETED') AS completed,
         SUM(status = 'CANCELLED') AS cancelled,
         ROUND(AVG(CASE WHEN status = 'COMPLETED' AND serving_at IS NOT NULL AND completed_at IS NOT NULL
                        THEN TIMESTAMPDIFF(SECOND, serving_at, completed_at) / 60 END), 1) AS avg_service_minutes
       FROM queues
       WHERE business_id = ? AND queue_date = ?`,
      [businessId, today]
    ),
    query(
      `SELECT queue_date, COUNT(*) AS total, SUM(status = 'COMPLETED') AS completed
         FROM queues
        WHERE business_id = ?
          AND queue_date BETWEEN ? AND ?
        GROUP BY queue_date
        ORDER BY queue_date ASC`,
      [businessId, chartDates[0], today]
    ),
    query(
      `SELECT q.id, q.queue_code, q.status, q.queue_number, q.created_at,
              s.name AS service_name, c.name AS counter_name
         FROM queues q
         JOIN services s ON s.id = q.service_id
         LEFT JOIN counters c ON c.id = q.counter_id
        WHERE q.business_id = ? AND q.queue_date = ?
        ORDER BY q.created_at DESC, q.id DESC
        LIMIT 8`,
      [businessId, today]
    ),
    query(
      `SELECT c.id, c.name, c.code, c.is_active,
              u.name AS staff_name,
              (SELECT q.queue_code FROM queues q
                WHERE q.counter_id = c.id
                  AND q.queue_date = ?
                  AND q.status IN ('CALLED','SERVING')
                ORDER BY q.id DESC LIMIT 1) AS active_queue_code,
              (SELECT q.status FROM queues q
                WHERE q.counter_id = c.id
                  AND q.queue_date = ?
                  AND q.status IN ('CALLED','SERVING')
                ORDER BY q.id DESC LIMIT 1) AS active_queue_status
         FROM counters c
         LEFT JOIN users u ON u.counter_id = c.id AND u.role = 'STAFF' AND u.is_active = 1
        WHERE c.business_id = ?
        ORDER BY c.name ASC`,
      [today, today, businessId]
    ),
    query(
      `SELECT s.name AS service_name, COUNT(*) AS total
         FROM queues q
         JOIN services s ON s.id = q.service_id
        WHERE q.business_id = ? AND q.queue_date = ?
        GROUP BY s.id, s.name
        ORDER BY total DESC
        LIMIT 5`,
      [businessId, today]
    )
  ]);

  const chartMap = new Map(chartRows.map((row) => [row.queue_date, row]));
  const chart = chartDates.map((date) => ({
    date,
    total: normalizeNumber(chartMap.get(date)?.total),
    completed: normalizeNumber(chartMap.get(date)?.completed)
  }));

  return {
    business: {
      id: business.id,
      name: business.name,
      logo_url: business.logo_url,
      timezone: business.timezone
    },
    date: today,
    summary: mapSummary(summaryRows[0]),
    chart,
    recent_queues: recent.map((row) => ({
      ...row,
      queue_number: Number(row.queue_number)
    })),
    counters: counters.map((row) => ({
      ...row,
      is_active: Boolean(row.is_active)
    })),
    top_services: topServices.map((row) => ({
      service_name: row.service_name,
      total: normalizeNumber(row.total)
    }))
  };
}

module.exports = { dailyReport, monthlyReport, serviceReport, dashboardStats };
