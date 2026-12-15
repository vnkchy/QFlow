const mysql = require('mysql2/promise');
const env = require('./env');

function buildSslConfig() {
  if (!env.db.ssl) return undefined;

  const ca = env.db.sslCa
    || (env.db.sslCaBase64
      ? Buffer.from(env.db.sslCaBase64, 'base64').toString('utf8')
      : '');

  return {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.db.sslRejectUnauthorized,
    ...(ca ? { ca } : {})
  };
}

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
  timezone: 'local'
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
