const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const int = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: int(process.env.PORT, 3000),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: int(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'qflow_db',
    ssl: bool(process.env.DB_SSL, false),
    sslCa: process.env.DB_SSL_CA || '',
    sslCaBase64: process.env.DB_SSL_CA_BASE64 || '',
    sslRejectUnauthorized: bool(process.env.DB_SSL_REJECT_UNAUTHORIZED, true)
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'qflow-development-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h'
  },
  queue: {
    callTimeoutSeconds: int(process.env.QUEUE_CALL_TIMEOUT_SECONDS, 120),
    recallTimeoutSeconds: int(process.env.QUEUE_RECALL_TIMEOUT_SECONDS, 60)
  },
  timezone: process.env.APP_TIMEZONE || 'Asia/Jakarta',
  corsOrigin: process.env.CORS_ORIGIN || '*'
};

process.env.TZ = env.timezone;

module.exports = env;
