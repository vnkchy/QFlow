const { query } = require('../config/db');

const HISTORY_WINDOW_DAYS = 30;
const MIN_SAMPLES = 3;

async function getServiceAverages(businessId) {
  const rows = await query(
    `SELECT service_id,
            AVG(TIMESTAMPDIFF(SECOND, serving_at, completed_at)) / 60 AS avg_minutes,
            COUNT(*) AS samples
       FROM queues
      WHERE business_id = ?
        AND status = 'COMPLETED'
        AND serving_at IS NOT NULL
        AND completed_at IS NOT NULL
        AND completed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY service_id`,
    [businessId, HISTORY_WINDOW_DAYS]
  );

  const map = new Map();
  for (const row of rows) {
    map.set(Number(row.service_id), {
      avgMinutes: Number(row.avg_minutes) || 0,
      samples: Number(row.samples) || 0
    });
  }
  return map;
}

async function getActiveCounterCount(businessId) {
  const rows = await query(
    `SELECT COUNT(*) AS total
       FROM counters c
      WHERE c.business_id = ?
        AND c.is_active = 1
        AND EXISTS (
          SELECT 1 FROM users u
           WHERE u.counter_id = c.id
             AND u.is_active = 1
             AND u.role = 'STAFF'
        )`,
    [businessId]
  );
  return Math.max(1, Number(rows[0]?.total) || 0);
}

function buildEstimate({ service, avgInfo, aheadCount, counterCount }) {
  const hasHistory = avgInfo && avgInfo.samples >= MIN_SAMPLES && avgInfo.avgMinutes > 0;
  const baseMinutes = hasHistory ? avgInfo.avgMinutes : Number(service.estimated_duration) || 15;
  const minutes = Math.max(0, Math.ceil((baseMinutes * Math.max(0, aheadCount)) / counterCount));
  return {
    position: aheadCount + 1,
    ahead_count: aheadCount,
    estimated_wait_minutes: minutes,
    average_service_minutes: Math.round(baseMinutes * 10) / 10,
    active_counters: counterCount,
    estimation_source: hasHistory ? 'history' : 'default',
    estimation_note:
      'Estimasi bersifat perkiraan dan dapat berubah sesuai kecepatan pelayanan.'
  };
}

async function estimateForService(businessId, service, queueDate) {
  const [avgMap, counterCount, aheadRows] = await Promise.all([
    getServiceAverages(businessId),
    getActiveCounterCount(businessId),
    query(
      `SELECT COUNT(*) AS total
         FROM queues
        WHERE business_id = ?
          AND service_id = ?
          AND queue_date = ?
          AND status = 'WAITING'`,
      [businessId, service.id, queueDate]
    )
  ]);

  return buildEstimate({
    service,
    avgInfo: avgMap.get(Number(service.id)),
    aheadCount: Number(aheadRows[0]?.total) || 0,
    counterCount
  });
}

async function decorateBusinessQueues(rows, businessId) {
  if (rows.length === 0) return rows;

  const dates = [...new Set(rows.map((row) => row.queue_date))];
  const [avgMap, counterCount, waitingRows] = await Promise.all([
    getServiceAverages(businessId),
    getActiveCounterCount(businessId),
    query(
      `SELECT id, service_id, queue_number, queue_date
         FROM queues
        WHERE business_id = ?
          AND status = 'WAITING'
          AND queue_date IN (${dates.map(() => '?').join(',')})
        ORDER BY queue_date, service_id, queue_number, id`,
      [businessId, ...dates]
    )
  ]);

  const groups = new Map();
  for (const row of waitingRows) {
    const key = `${row.queue_date}|${row.service_id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  return rows.map((row) => {
    const result = { ...row };
    if (row.status !== 'WAITING') {
      result.position = 0;
      result.estimated_wait_minutes = 0;
      return result;
    }
    const key = `${row.queue_date}|${row.service_id}`;
    const group = groups.get(key) || [];
    const index = group.findIndex((item) => Number(item.id) === Number(row.id));
    const ahead = index >= 0 ? index : 0;
    const service = { id: row.service_id, estimated_duration: row.estimated_duration };
    const estimate = buildEstimate({
      service,
      avgInfo: avgMap.get(Number(row.service_id)),
      aheadCount: ahead,
      counterCount
    });
    return { ...result, ...estimate };
  });
}

async function decorateQueues(rows, businessId = null) {
  if (rows.length === 0) return rows;
  if (businessId) {
    return decorateBusinessQueues(rows, businessId);
  }

  const byBusiness = new Map();
  rows.forEach((row, index) => {
    const key = Number(row.business_id);
    if (!byBusiness.has(key)) byBusiness.set(key, []);
    byBusiness.get(key).push({ row, index });
  });

  if (byBusiness.size === 1) {
    const [onlyBusinessId] = byBusiness.keys();
    return decorateBusinessQueues(rows, onlyBusinessId);
  }

  const results = new Array(rows.length);
  for (const [bId, entries] of byBusiness.entries()) {
    const decorated = await decorateBusinessQueues(
      entries.map((entry) => entry.row),
      bId
    );
    entries.forEach((entry, idx) => {
      results[entry.index] = decorated[idx];
    });
  }
  return results;
}

async function estimateForQueue(businessId, queue, service) {
  const [avgMap, counterCount, aheadRows] = await Promise.all([
    getServiceAverages(businessId),
    getActiveCounterCount(businessId),
    query(
      `SELECT COUNT(*) AS total
         FROM queues
        WHERE business_id = ?
          AND service_id = ?
          AND queue_date = ?
          AND status = 'WAITING'
          AND queue_number < ?`,
      [businessId, queue.service_id, queue.queue_date, queue.queue_number]
    )
  ]);

  return buildEstimate({
    service,
    avgInfo: avgMap.get(Number(queue.service_id)),
    aheadCount: Number(aheadRows[0]?.total) || 0,
    counterCount
  });
}

module.exports = {
  getServiceAverages,
  getActiveCounterCount,
  estimateForService,
  estimateForQueue,
  decorateQueues
};
