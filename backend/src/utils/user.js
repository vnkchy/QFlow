function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    business_id: row.business_id,
    business_name: row.business_name || null,
    business_timezone: row.business_timezone || null,
    counter_id: row.counter_id,
    counter_name: row.counter_name || null,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

module.exports = { sanitizeUser };
