const { query } = require('./db');

// Kolom yang ditambahkan setelah skema awal (lihat database/migrations/001_business_operational_features.sql).
// Migrasi ini idempotent: hanya kolom/index yang belum ada yang dibuat, sehingga aman untuk
// instalasi baru maupun database lama (mis. cloud/TiDB yang belum dimigrasi manual).
const TABLES = [
  {
    name: 'businesses',
    columns: [
      ['open_time', "TIME NOT NULL DEFAULT '09:00:00'"],
      ['close_time', "TIME NOT NULL DEFAULT '21:00:00'"],
      ['is_temporarily_closed', 'TINYINT(1) NOT NULL DEFAULT 0'],
      ['latitude', 'DECIMAL(10,7) NULL'],
      ['longitude', 'DECIMAL(10,7) NULL'],
      ['google_maps_url', 'VARCHAR(500) NULL'],
      ['daily_queue_limit', 'INT UNSIGNED NULL'],
      ['require_qr_scan', 'TINYINT(1) NOT NULL DEFAULT 0'],
      ['qr_token', 'VARCHAR(64) NULL'],
      ['require_location_validation', 'TINYINT(1) NOT NULL DEFAULT 0'],
      ['location_radius_m', 'INT UNSIGNED NOT NULL DEFAULT 100']
    ]
  },
  {
    name: 'queues',
    columns: [
      ['customer_latitude', 'DECIMAL(10,7) NULL'],
      ['customer_longitude', 'DECIMAL(10,7) NULL'],
      ['location_distance_m', 'INT UNSIGNED NULL'],
      ['qr_verified', 'TINYINT(1) NOT NULL DEFAULT 0']
    ]
  }
];

const INDEXES = [
  {
    table: 'businesses',
    name: 'uq_businesses_qr_token',
    sql: 'ALTER TABLE businesses ADD UNIQUE KEY uq_businesses_qr_token (qr_token)'
  }
];

async function existingColumns(table) {
  const rows = await query(
    `SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table]
  );
  return new Set(rows.map((row) => String(row.name || '').toLowerCase()));
}

async function ensureSchema() {
  const applied = [];

  for (const table of TABLES) {
    const existing = await existingColumns(table.name);
    for (const [column, definition] of table.columns) {
      if (existing.has(column)) continue;
      await query(`ALTER TABLE ${table.name} ADD COLUMN ${column} ${definition}`);
      applied.push(`${table.name}.${column}`);
    }
  }

  for (const index of INDEXES) {
    const rows = await query(
      `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
      [index.table, index.name]
    );
    if (rows.length === 0) {
      await query(index.sql);
      applied.push(`${index.table}.${index.name}`);
    }
  }

  return applied;
}

module.exports = { ensureSchema };
