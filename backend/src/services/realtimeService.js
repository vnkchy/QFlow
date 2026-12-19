const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const env = require('../config/env');
const { query } = require('../config/db');
const { sanitizeUser } = require('../utils/user');

let io = null;

function allowedOrigins() {
  if (env.corsOrigin === '*') return true;
  return env.corsOrigin.split(',').map((item) => item.trim()).filter(Boolean);
}

async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch (error) {
      return next(new Error('unauthorized'));
    }

    const rows = await query(
      `SELECT u.*, b.name AS business_name, b.timezone AS business_timezone,
              b.is_active AS business_active,
              c.name AS counter_name, c.is_active AS counter_active
         FROM users u
         LEFT JOIN businesses b ON b.id = u.business_id
         LEFT JOIN counters c ON c.id = u.counter_id
        WHERE u.id = ? LIMIT 1`,
      [payload.sub]
    );
    if (rows.length === 0) return next(new Error('unauthorized'));
    const row = rows[0];
    if (!row.is_active) return next(new Error('account_inactive'));
    if (row.business_id && !row.business_active) return next(new Error('business_inactive'));

    const user = sanitizeUser(row);
    const requestedBusinessId = Number(socket.handshake.auth?.business_id) || null;
    socket.data.user = user;
    socket.data.businessId =
      user.role === 'SUPER_ADMIN' ? requestedBusinessId : user.business_id || null;
    return next();
  } catch (error) {
    return next(new Error('unauthorized'));
  }
}

function init(server) {
  if (io) return io;
  io = new Server(server, {
    cors: {
      origin: allowedOrigins(),
      methods: ['GET', 'POST']
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 20000
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const businessId = socket.data.businessId;
    if (user.role === 'CUSTOMER') {
      socket.join(`user:${user.id}`);
      socket.join('public:businesses');
    } else if (businessId) {
      socket.join(`business:${businessId}`);
    }

    socket.emit('realtime:ready', {
      socket_id: socket.id,
      user_id: user.id,
      role: user.role,
      business_id: businessId
    });

    socket.on('subscribe:business', (requestedId) => {
      const targetId = Number(requestedId);
      if (!targetId) return;
      if (user.role !== 'SUPER_ADMIN' && Number(user.business_id) !== targetId) return;
      for (const room of socket.rooms) {
        if (room.startsWith('business:')) socket.leave(room);
      }
      socket.join(`business:${targetId}`);
      socket.data.businessId = targetId;
    });
  });

  return io;
}

function emitQueueUpdate({ businessId, queueId, customerId = null, action, status }) {
  if (!io) return;
  const payload = {
    queue_id: Number(queueId),
    business_id: Number(businessId),
    action,
    status,
    at: new Date().toISOString()
  };
  if (businessId) io.to(`business:${businessId}`).emit('queue:updated', payload);
  if (customerId) io.to(`user:${customerId}`).emit('queue:updated', payload);
}

function emitBusinessUpdate(businessId, payload = {}) {
  if (!io || !businessId) return;
  const eventPayload = {
    business_id: Number(businessId),
    ...payload,
    at: new Date().toISOString()
  };
  io.to(`business:${businessId}`).emit('business:updated', eventPayload);
  io.to('public:businesses').emit('business:updated', eventPayload);
}

function getIo() {
  return io;
}

function close() {
  if (!io) return;
  io.close();
  io = null;
}

module.exports = {
  init,
  emitQueueUpdate,
  emitBusinessUpdate,
  getIo,
  close
};
