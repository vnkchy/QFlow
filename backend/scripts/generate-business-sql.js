// Generates database/seed-businesses.sql from business-catalog.js.
// The SQL is idempotent and uses slug/email/name uniqueness instead of fixed IDs,
// so it is safe to run on TiDB where existing IDs may differ.
const fs = require('fs');
const path = require('path');
const {
  EXTRA_BUSINESSES,
  ADMIN_HASH,
  STAFF_HASH
} = require('./business-catalog');

function q(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

const lines = [];
lines.push('-- QFlow additional demo businesses');
lines.push('-- Idempotent: safe to import repeatedly. Import after database/qflow.sql');
lines.push('USE qflow_db;');
lines.push('');
lines.push('-- Business admin password: Admin123!');
lines.push('-- Business staff password: Staff123!');
lines.push('');

for (const b of EXTRA_BUSINESSES) {
  lines.push(`-- ============================================================`);
  lines.push(`-- ${b.name}`);
  lines.push(`-- ============================================================`);
  lines.push(
    `INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)\n` +
      `VALUES (${q(b.name)}, ${q(b.slug)}, NULL, ${q(b.address)}, ${q(b.phone)}, ${q(b.description)}, 'Asia/Jakarta', 1)\n` +
      `ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),\n` +
      `  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);`
  );
  lines.push(`SET @bid := (SELECT id FROM businesses WHERE slug = ${q(b.slug)} LIMIT 1);`);

  for (const s of b.services) {
    lines.push(
      `INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)\n` +
        `VALUES (@bid, ${q(s.name)}, ${q(s.description)}, ${money(s.price)}, ${s.duration}, ${q(s.prefix)}, 1)\n` +
        `ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),\n` +
        `  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);`
    );
  }

  for (const c of b.counters) {
    lines.push(
      `INSERT INTO counters (business_id, name, code, is_active)\n` +
        `VALUES (@bid, ${q(c.name)}, ${q(c.code)}, 1)\n` +
        `ON DUPLICATE KEY UPDATE code = VALUES(code);`
    );
  }

  for (let day = 0; day <= 6; day += 1) {
    const isSunday = day === 0;
    const open = isSunday ? '10:00:00' : '08:00:00';
    const close = isSunday ? '18:00:00' : '21:00:00';
    lines.push(
      `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)\n` +
        `VALUES (@bid, ${day}, '${open}', '${close}', 0)\n` +
        `ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);`
    );
  }

  const users = [{ ...b.admin, role: 'BUSINESS_ADMIN', hash: ADMIN_HASH, counter: null }];
  for (const staff of b.staff) {
    users.push({ ...staff, role: 'STAFF', hash: STAFF_HASH, counter: staff.counter || null });
  }

  for (const u of users) {
    const counterExpr = u.counter
      ? `(SELECT id FROM counters WHERE business_id = @bid AND name = ${q(u.counter)} LIMIT 1)`
      : 'NULL';
    lines.push(
      `INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)\n` +
        `VALUES (@bid, ${counterExpr}, ${q(u.name)}, ${q(u.email)}, NULL, ${q(u.hash)}, ${q(u.role)}, 1)\n` +
        `ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),\n` +
        `  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);`
    );
  }

  lines.push('');
}

const output = lines.join('\n') + '\n';
const target = path.resolve(__dirname, '..', '..', 'database', 'seed-businesses.sql');
fs.writeFileSync(target, output, 'utf8');
console.log(`Wrote ${target} (${EXTRA_BUSINESSES.length} businesses)`);
