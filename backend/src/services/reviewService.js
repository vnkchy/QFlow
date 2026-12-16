const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logActivity } = require('../utils/activity');

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS reviews (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    business_id INT UNSIGNED NOT NULL,
    queue_id    BIGINT UNSIGNED NOT NULL,
    customer_id INT UNSIGNED NOT NULL,
    rating      TINYINT UNSIGNED NOT NULL,
    comment     VARCHAR(500) NULL,
    is_visible  TINYINT(1) NOT NULL DEFAULT 1,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_queue (queue_id),
    KEY idx_reviews_business_created (business_id, created_at),
    KEY idx_reviews_customer (customer_id),
    CONSTRAINT fk_reviews_business
      FOREIGN KEY (business_id) REFERENCES businesses (id)
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_reviews_queue
      FOREIGN KEY (queue_id) REFERENCES queues (id)
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_reviews_customer
      FOREIGN KEY (customer_id) REFERENCES users (id)
      ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

let schemaPromise = null;

async function ensureReviewsTable() {
  if (!schemaPromise) {
    schemaPromise = query(CREATE_TABLE_SQL).catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

function serializeReview(row) {
  if (!row) return null;
  return {
    ...row,
    rating: Number(row.rating),
    is_visible: row.is_visible === undefined ? true : Boolean(row.is_visible)
  };
}

function parseRating(value) {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(422, 'Rating harus berupa angka 1 sampai 5');
  }
  return rating;
}

function parseComment(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > 500) throw new ApiError(422, 'Ulasan maksimal 500 karakter');
  return text;
}

async function getReviewForQueue(queueId) {
  await ensureReviewsTable();
  const rows = await query(
    `SELECT id, business_id, queue_id, customer_id, rating, comment, is_visible, created_at, updated_at
       FROM reviews WHERE queue_id = ? LIMIT 1`,
    [queueId]
  );
  return serializeReview(rows[0]);
}

async function createReview(user, queueId, payload = {}, ipAddress = null) {
  await ensureReviewsTable();

  const id = Number(queueId);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(422, 'ID antrean tidak valid');

  const queues = await query('SELECT * FROM queues WHERE id = ? LIMIT 1', [id]);
  if (queues.length === 0) throw new ApiError(404, 'Antrean tidak ditemukan');
  const queue = queues[0];

  if (user.role !== 'CUSTOMER' || Number(queue.customer_id) !== Number(user.id)) {
    throw new ApiError(403, 'Anda tidak dapat mengulas antrean ini');
  }
  if (queue.status !== 'COMPLETED') {
    throw new ApiError(422, 'Ulasan hanya dapat diberikan untuk antrean yang sudah selesai');
  }

  const existing = await query('SELECT id FROM reviews WHERE queue_id = ? LIMIT 1', [id]);
  if (existing.length > 0) {
    throw new ApiError(409, 'Antrean ini sudah diberi ulasan');
  }

  const rating = parseRating(payload.rating);
  const comment = parseComment(payload.comment);

  let reviewId;
  try {
    const result = await query(
      `INSERT INTO reviews (business_id, queue_id, customer_id, rating, comment)
       VALUES (?, ?, ?, ?, ?)`,
      [queue.business_id, id, user.id, rating, comment]
    );
    reviewId = result.insertId;
  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      throw new ApiError(409, 'Antrean ini sudah diberi ulasan');
    }
    throw error;
  }

  await logActivity({
    businessId: queue.business_id,
    userId: user.id,
    action: 'REVIEW_CREATED',
    entityType: 'review',
    entityId: reviewId,
    description: `Ulasan ${rating}/5 untuk antrean ${queue.queue_code}`,
    ipAddress
  });

  return getReviewForQueue(id);
}

async function listReviews(businessId, filters = {}) {
  await ensureReviewsTable();

  const conditions = [];
  const params = [];
  if (businessId) {
    conditions.push('r.business_id = ?');
    params.push(businessId);
  }
  if (filters.rating !== undefined && filters.rating !== '') {
    const rating = Number(filters.rating);
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      conditions.push('r.rating = ?');
      params.push(rating);
    }
  }
  if (filters.search) {
    const term = `%${String(filters.search).trim()}%`;
    conditions.push('(u.name LIKE ? OR u.email LIKE ? OR r.comment LIKE ? OR q.queue_code LIKE ? OR s.name LIKE ?)');
    params.push(term, term, term, term, term);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await query(
    `SELECT r.id, r.business_id, b.name AS business_name, r.queue_id, q.queue_code,
            s.name AS service_name, r.customer_id, u.name AS customer_name, u.email AS customer_email,
            r.rating, r.comment, r.is_visible, r.created_at
       FROM reviews r
       JOIN businesses b ON b.id = r.business_id
       JOIN queues q ON q.id = r.queue_id
       LEFT JOIN services s ON s.id = q.service_id
       LEFT JOIN users u ON u.id = r.customer_id
      ${where}
      ORDER BY r.created_at DESC, r.id DESC`,
    params
  );

  const items = rows.map(serializeReview);
  const total = items.length;
  const average = total > 0
    ? Math.round((items.reduce((sum, item) => sum + item.rating, 0) / total) * 10) / 10
    : 0;

  return { summary: { total, average }, items };
}

async function getPublicBusinessReviews(businessId) {
  await ensureReviewsTable();

  const id = Number(businessId);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(422, 'ID usaha tidak valid');

  const businesses = await query('SELECT id FROM businesses WHERE id = ? AND is_active = 1 LIMIT 1', [id]);
  if (businesses.length === 0) throw new ApiError(404, 'Usaha tidak ditemukan');

  const summaryRows = await query(
    `SELECT COUNT(*) AS total, ROUND(AVG(rating), 1) AS average
       FROM reviews WHERE business_id = ? AND is_visible = 1`,
    [id]
  );
  const items = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at,
            u.name AS customer_name, s.name AS service_name
       FROM reviews r
       JOIN queues q ON q.id = r.queue_id
       LEFT JOIN users u ON u.id = r.customer_id
       LEFT JOIN services s ON s.id = q.service_id
      WHERE r.business_id = ? AND r.is_visible = 1
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 20`,
    [id]
  );

  const total = Number(summaryRows[0]?.total) || 0;
  const average = summaryRows[0]?.average === null || summaryRows[0]?.average === undefined
    ? 0
    : Number(summaryRows[0].average);

  return {
    summary: { total, average },
    items: items.map(serializeReview)
  };
}

module.exports = {
  ensureReviewsTable,
  createReview,
  getReviewForQueue,
  listReviews,
  getPublicBusinessReviews
};
