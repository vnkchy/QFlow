const path = require('path');
const os = require('os');
const http = require('http');
const express = require('express');
const cors = require('cors');
const env = require('./src/config/env');
const { testConnection, pool } = require('./src/config/db');
const apiRoutes = require('./src/routes');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');
const reviewService = require('./src/services/reviewService');
const { ensureSchema } = require('./src/config/schema');
const realtimeService = require('./src/services/realtimeService');

const app = express();
const frontendDir = path.resolve(__dirname, '../frontend');

app.disable('x-powered-by');
app.set('trust proxy', true);

app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((item) => item.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'QFlow API is running',
    data: {
      service: 'qflow-backend',
      version: '1.0.0',
      time: new Date().toISOString()
    }
  });
});

app.use('/api', apiRoutes);

app.get('/', (req, res) => res.redirect('/login.html'));
app.get('/admin', (req, res) => res.redirect('/admin/dashboard.html'));
app.get('/admin/', (req, res) => res.redirect('/admin/dashboard.html'));
app.get('/staff', (req, res) => res.redirect('/staff/index.html'));
app.get('/staff/', (req, res) => res.redirect('/staff/index.html'));

app.use(
  express.static(frontendDir, {
    extensions: ['html'],
    index: ['index.html'],
    setHeaders: (res, filePath) => {
      if (path.extname(filePath).toLowerCase() === '.html') {
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    }
  })
);

app.use(notFound);
app.use(errorHandler);

function localAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) addresses.push(entry.address);
    }
  }
  return addresses;
}

async function start() {
  try {
    env.assertProductionConfig();
  } catch (error) {
    console.error('[config] invalid production configuration:', error.message);
    process.exit(1);
  }

  try {
    await testConnection();
    console.log(`[db] connected to ${env.db.host}:${env.db.port}/${env.db.database}`);
  } catch (error) {
    console.error('[db] connection failed:', error.message);
    console.error('Pastikan MySQL berjalan, database sudah diimpor, dan backend/.env benar.');
    process.exit(1);
  }

  try {
    const applied = await ensureSchema();
    if (applied.length > 0) {
      console.log(`[db] schema migrated: ${applied.join(', ')}`);
    }
  } catch (error) {
    console.error('[db] failed to migrate schema:', error.message);
  }

  try {
    await reviewService.ensureReviewsTable();
    console.log('[db] reviews table ready');
  } catch (error) {
    console.error('[db] failed to ensure reviews table:', error.message);
  }

  const server = http.createServer(app);
  realtimeService.init(server);
  server.listen(env.port, env.host, () => {
    console.log('============================================================');
    console.log(' QFlow - Smart Queue Management System');
    console.log('============================================================');
    console.log(` Local      : http://localhost:${env.port}`);
    for (const address of localAddresses()) {
      console.log(` Network    : http://${address}:${env.port}`);
    }
    console.log(` Admin      : http://localhost:${env.port}/admin/dashboard.html`);
    console.log(` Staff      : http://localhost:${env.port}/staff/index.html`);
    console.log(` API health : http://localhost:${env.port}/api/health`);
    console.log(` Realtime   : Socket.IO (JWT room per usaha/pelanggan)`);
    console.log('============================================================');
  });

  const shutdown = (signal) => {
    console.log(`\n[server] ${signal} received, shutting down...`);
    realtimeService.close();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();

module.exports = app;
