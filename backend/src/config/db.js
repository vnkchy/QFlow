const mysql = require('mysql2/promise');
const env = require('./env');

function buildSslConfig() {
  if (!env.db.ssl) return undefined;

  const caText = env.db.sslCa
    || (env.db.sslCaBase64
      ? Buffer.from(env.db.sslCaBase64, 'base64').toString('utf8')
      : '');
  const ca = caText.includes('BEGIN CERTIFICATE') ? caText : '';

  if (!ca) {
    console.warn('[db] CA certificate not set; TLS certificate verification disabled.');
  }

  return {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: Boolean(ca) && env.db.sslRejectUnauthorized,
    ...(ca ? { ca } : {})
  };
}

function timezoneOffset(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset'
    }).formatToParts(new Date());
    const zone = parts.find((part) => part.type === 'timeZoneName')?.value || '';
    const match = zone.match(/GMT([+-]\d{2}:\d{2})/);
    if (match) return match[1];
  } catch (error) {
    // fall through to UTC
  }
  return '+00:00';
}

const dbTimezone = timezoneOffset(env.timezone);

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  ssl: buildSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  timezone: dbTimezone
});

pool.on('connection', (connection) => {
  connection.query(`SET time_zone = '${dbTimezone}'`, (error) => {
    if (error) console.error('[db] failed to set session time_zone:', error.message);
  });
});

async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch (_) {
      // ignore rollback failure
    }
    throw error;
  } finally {
    conn.release();
  }
}

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.query('SELECT 1');
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, withTransaction, testConnection };
