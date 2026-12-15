const { query } = require('../config/db');

async function logActivity({
  businessId = null,
  userId = null,
  action,
  entityType = null,
  entityId = null,
  description = null,
  ipAddress = null
}) {
  try {
    await query(
      `INSERT INTO activity_logs
        (business_id, user_id, action, entity_type, entity_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [businessId, userId, action, entityType, entityId, description, ipAddress]
    );
  } catch (error) {
    console.error('[activity_logs] failed:', error.message);
  }
}

module.exports = { logActivity };
