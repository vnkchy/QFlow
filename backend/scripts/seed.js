const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { pool } = require('../src/config/db');
const { EXTRA_BUSINESSES, ADMIN_PASSWORD, STAFF_PASSWORD } = require('./business-catalog');

const DEMO_CREDENTIALS = [
  { name: 'Super Admin', email: 'superadmin@qflow.test', password: 'Super123!', role: 'SUPER_ADMIN', counter: null },
  { name: 'Admin QFlow Barbershop', email: 'admin@qflow.test', password: 'Admin123!', role: 'BUSINESS_ADMIN', counter: null },
  { name: 'Rizky Pratama', email: 'staff1@qflow.test', password: 'Staff123!', role: 'STAFF', counter: 'Loket 1' },
  { name: 'Dewi Lestari', email: 'staff2@qflow.test', password: 'Staff123!', role: 'STAFF', counter: 'Loket 2' },
  { name: 'Budi Santoso', email: 'customer@qflow.test', password: 'Customer123!', role: 'CUSTOMER', counter: null }
];

const SERVICES = [
  { name: 'Potong Rambut', description: 'Potong rambut pria dan anak', duration: 20, prefix: 'A' },
  { name: 'Cukur Jenggot', description: 'Perapian jenggot dan kumis', duration: 15, prefix: 'B' },
  { name: 'Cuci & Styling', description: 'Cuci rambut dan penataan', duration: 25, prefix: 'C' },
  { name: 'Paket Lengkap', description: 'Potong, cuci, styling, dan cukur', duration: 45, prefix: 'D' }
];

const COUNTERS = [
  { name: 'Loket 1', code: 'L1' },
  { name: 'Loket 2', code: 'L2' }
];

function pad(number) {
  return String(number).padStart(2, '0');
}

function timeAt(date, hour, minute) {
  return `${date} ${pad(hour)}:${pad(minute)}:00`;
}

function shiftDate(dateString, offset) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function todayString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

async function ensureBusiness(conn) {
  const [rows] = await conn.query('SELECT * FROM businesses WHERE slug = ? LIMIT 1', ['qflow-barbershop']);
  if (rows.length > 0) return rows[0].id;

  const [result] = await conn.query(
    `INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      'QFlow Barbershop',
      'qflow-barbershop',
      null,
      'Jl. Merdeka No. 88, Jakarta',
      '021-5550100',
      'Barbershop modern dengan pelayanan cepat dan nyaman.',
      'Asia/Jakarta'
    ]
  );
  return result.insertId;
}

async function ensureServices(conn, businessId) {
  const map = new Map();
  for (const service of SERVICES) {
    await conn.query(
      `INSERT INTO services (business_id, name, description, estimated_duration, prefix, is_active)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE description = VALUES(description),
                               estimated_duration = VALUES(estimated_duration),
                               prefix = VALUES(prefix)`,
      [businessId, service.name, service.description, service.duration, service.prefix]
    );
    const [rows] = await conn.query('SELECT * FROM services WHERE business_id = ? AND name = ?', [
      businessId,
      service.name
    ]);
    map.set(service.name, rows[0]);
  }
  return map;
}

async function ensureCounters(conn, businessId) {
  const map = new Map();
  for (const counter of COUNTERS) {
    await conn.query(
      `INSERT INTO counters (business_id, name, code, is_active)
       VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE code = VALUES(code)`,
      [businessId, counter.name, counter.code]
    );
    const [rows] = await conn.query('SELECT * FROM counters WHERE business_id = ? AND name = ?', [
      businessId,
      counter.name
    ]);
    map.set(counter.name, rows[0]);
  }
  return map;
}

async function ensureUsers(conn, businessId, counters) {
  const map = new Map();
  for (const user of DEMO_CREDENTIALS) {
    const [existing] = await conn.query('SELECT * FROM users WHERE email = ? LIMIT 1', [user.email]);
    if (existing.length > 0) {
      map.set(user.email, existing[0]);
      continue;
    }
    const hash = await bcrypt.hash(user.password, 10);
    const counterId = user.counter ? counters.get(user.counter).id : null;
    const [result] = await conn.query(
      `INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        user.role === 'CUSTOMER' || user.role === 'SUPER_ADMIN' ? null : businessId,
        counterId,
        user.name,
        user.email,
        null,
        hash,
        user.role
      ]
    );
    const [rows] = await conn.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    map.set(user.email, rows[0]);
  }
  return map;
}

async function ensureOperatingHours(conn, businessId) {
  for (let day = 0; day <= 6; day += 1) {
    const isSunday = day === 0;
    await conn.query(
      `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
       VALUES (?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time)`,
      [businessId, day, isSunday ? '10:00:00' : '09:00:00', isSunday ? '18:00:00' : '21:00:00']
    );
  }
}

async function insertHistory(conn, queue, fromStatus, toStatus, action, performedBy, at, notes) {
  await conn.query(
    `INSERT INTO queue_histories
      (queue_id, business_id, from_status, to_status, action, performed_by, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [queue.id, queue.businessId, fromStatus, toStatus, action, performedBy, notes, at]
  );
}

async function createDemoQueue(conn, context) {
  const { businessId, service, date, number, status, startHour, staffId, staffName } = context;
  const code = `${service.prefix}-${String(number).padStart(3, '0')}`;
  const created = timeAt(date, startHour, 0);
  const called = timeAt(date, startHour, 5);
  const serving = timeAt(date, startHour, 8);
  const completedMinute = 8 + Number(service.estimated_duration);
  const completedHour = startHour + Math.floor(completedMinute / 60);
  const completed = timeAt(date, completedHour, completedMinute % 60);
  const skipped = timeAt(date, startHour, 18);
  const cancelled = timeAt(date, startHour, 3);

  const fields = {
    called_at: null,
    serving_at: null,
    completed_at: null,
    skipped_at: null,
    cancelled_at: null,
    call_expires_at: null,
    recall_count: 0,
    skip_count: 0
  };

  if (status === 'COMPLETED') {
    fields.called_at = called;
    fields.serving_at = serving;
    fields.completed_at = completed;
  } else if (status === 'SKIPPED') {
    fields.called_at = called;
    fields.skipped_at = skipped;
    fields.skip_count = 1;
  } else if (status === 'CANCELLED') {
    fields.cancelled_at = cancelled;
  }

  const counterId = status === 'WAITING' ? null : context.counterId;
  const handledBy = status === 'WAITING' ? null : staffId;

  const [result] = await conn.query(
    `INSERT INTO queues
      (business_id, service_id, counter_id, created_by, handled_by, queue_number, queue_code,
       queue_date, status, customer_name, customer_phone, called_at, serving_at, completed_at,
       skipped_at, cancelled_at, recall_count, skip_count, requeue_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      businessId,
      service.id,
      counterId,
      staffId,
      handledBy,
      number,
      code,
      date,
      status,
      `Pelanggan ${code}`,
      '081200000000',
      fields.called_at,
      fields.serving_at,
      fields.completed_at,
      fields.skipped_at,
      fields.cancelled_at,
      fields.recall_count,
      fields.skip_count,
      created,
      fields.completed_at || fields.skipped_at || fields.cancelled_at || called
    ]
  );

  const queue = { id: result.insertId, businessId };
  await insertHistory(conn, queue, null, 'WAITING', 'CREATED', staffId, created, `Antrean ${code} dibuat`);

  if (status === 'COMPLETED') {
    await insertHistory(conn, queue, 'WAITING', 'CALLED', 'CALLED', staffId, called, `Dipanggil oleh ${staffName}`);
    await insertHistory(conn, queue, 'CALLED', 'SERVING', 'STARTED', staffId, serving, 'Pelayanan dimulai');
    await insertHistory(conn, queue, 'SERVING', 'COMPLETED', 'COMPLETED', staffId, completed, 'Pelayanan selesai');
  } else if (status === 'SKIPPED') {
    await insertHistory(conn, queue, 'WAITING', 'CALLED', 'CALLED', staffId, called, `Dipanggil oleh ${staffName}`);
    await insertHistory(conn, queue, 'CALLED', 'SKIPPED', 'SKIPPED', staffId, skipped, 'Pelanggan tidak hadir');
  } else if (status === 'CANCELLED') {
    await insertHistory(conn, queue, 'WAITING', 'CANCELLED', 'CANCELLED', staffId, cancelled, 'Antrean dibatalkan');
  }

  return { id: result.insertId, number };
}

async function seedDemoQueues(conn, businessId, services, counters, users) {
  const [existing] = await conn.query('SELECT COUNT(*) AS total FROM queues WHERE business_id = ?', [businessId]);
  if (Number(existing[0].total) > 0) {
    console.log('[seed] demo queues already exist, skipping queue history');
    return;
  }

  const today = todayString();
  const staffList = [
    { id: users.get('staff1@qflow.test').id, name: 'Rizky Pratama', counterId: counters.get('Loket 1').id },
    { id: users.get('staff2@qflow.test').id, name: 'Dewi Lestari', counterId: counters.get('Loket 2').id }
  ];

  const plan = [
    { offset: -3, items: [['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cuci & Styling', 'SKIPPED'], ['Paket Lengkap', 'CANCELLED']] },
    { offset: -2, items: [['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cuci & Styling', 'COMPLETED'], ['Paket Lengkap', 'SKIPPED']] },
    { offset: -1, items: [['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Potong Rambut', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cuci & Styling', 'CANCELLED']] },
    { offset: 0, items: [['Potong Rambut', 'COMPLETED'], ['Cukur Jenggot', 'COMPLETED'], ['Cuci & Styling', 'WAITING'], ['Paket Lengkap', 'WAITING'], ['Potong Rambut', 'WAITING']] }
  ];

  for (const day of plan) {
    const date = shiftDate(today, day.offset);
    const sequence = new Map();
    let slot = 0;

    for (const [serviceName, status] of day.items) {
      const service = services.get(serviceName);
      const number = (sequence.get(serviceName) || 0) + 1;
      sequence.set(serviceName, number);
      const staff = staffList[slot % staffList.length];
      const startHour = 9 + Math.floor(slot / 2);
      await createDemoQueue(conn, {
        businessId,
        service,
        date,
        number,
        status,
        startHour,
        staffId: staff.id,
        staffName: staff.name,
        counterId: staff.counterId
      });
      slot += 1;
    }

    for (const [serviceName, lastNumber] of sequence.entries()) {
      const service = services.get(serviceName);
      await conn.query(
        `INSERT INTO queue_counters (business_id, service_id, queue_date, last_number)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE last_number = GREATEST(last_number, VALUES(last_number))`,
        [businessId, service.id, date, lastNumber]
      );
    }
  }
  console.log('[seed] demo queue history created');
}

async function ensureCatalogUser(conn, businessId, user) {
  const [existing] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [user.email]);
  if (existing.length > 0) return existing[0].id;
  const hash = await bcrypt.hash(user.password, 10);
  const [result] = await conn.query(
    `INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [businessId, user.counterId, user.name, user.email, null, hash, user.role]
  );
  return result.insertId;
}

async function ensureCatalogBusinesses(conn) {
  const created = [];
  for (const def of EXTRA_BUSINESSES) {
    const [rows] = await conn.query('SELECT id FROM businesses WHERE slug = ? LIMIT 1', [def.slug]);
    let businessId;
    if (rows.length > 0) {
      businessId = rows[0].id;
    } else {
      const [result] = await conn.query(
        `INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
         VALUES (?, ?, NULL, ?, ?, ?, 'Asia/Jakarta', 1)`,
        [def.name, def.slug, def.address || null, def.phone || null, def.description || null]
      );
      businessId = result.insertId;
      created.push(def.name);
    }

    for (const service of def.services) {
      await conn.query(
        `INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE description = VALUES(description),
                                 price = VALUES(price),
                                 estimated_duration = VALUES(estimated_duration),
                                 prefix = VALUES(prefix)`,
        [businessId, service.name, service.description || null, service.price ?? null, service.duration, service.prefix]
      );
    }

    const counterMap = new Map();
    for (const counter of def.counters) {
      await conn.query(
        `INSERT INTO counters (business_id, name, code, is_active)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE code = VALUES(code)`,
        [businessId, counter.name, counter.code]
      );
      const [counterRows] = await conn.query(
        'SELECT id FROM counters WHERE business_id = ? AND name = ? LIMIT 1',
        [businessId, counter.name]
      );
      counterMap.set(counter.name, counterRows[0].id);
    }

    for (let day = 0; day <= 6; day += 1) {
      const isSunday = day === 0;
      await conn.query(
        `INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
         VALUES (?, ?, ?, ?, 0)
         ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time)`,
        [businessId, day, isSunday ? '10:00:00' : '08:00:00', isSunday ? '18:00:00' : '21:00:00']
      );
    }

    await ensureCatalogUser(conn, businessId, {
      name: def.admin.name,
      email: def.admin.email,
      role: 'BUSINESS_ADMIN',
      password: ADMIN_PASSWORD,
      counterId: null
    });

    for (const staff of def.staff) {
      await ensureCatalogUser(conn, businessId, {
        name: staff.name,
        email: staff.email,
        role: 'STAFF',
        password: STAFF_PASSWORD,
        counterId: staff.counter ? counterMap.get(staff.counter) : null
      });
    }
  }
  return created;
}

async function seedProductionSuperAdmin(conn) {
  const email = String(process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.SEED_ADMIN_PASSWORD || '');
  const name = String(process.env.SEED_ADMIN_NAME || 'Super Admin').trim().slice(0, 120) || 'Super Admin';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('SEED_ADMIN_EMAIL wajib diisi email yang valid untuk bootstrap produksi.');
  }
  if (password.length < 10) {
    throw new Error('SEED_ADMIN_PASSWORD wajib diisi minimal 10 karakter untuk bootstrap produksi.');
  }

  const [existing] = await conn.query('SELECT id, role FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length > 0) {
    console.log(`[seed:prod] Akun ${email} sudah ada (role: ${existing[0].role}), dilewati.`);
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await conn.query(
    `INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
     VALUES (NULL, NULL, ?, ?, NULL, ?, 'SUPER_ADMIN', 1)`,
    [name, email, hash]
  );
  console.log(`[seed:prod] Akun SUPER_ADMIN produksi dibuat untuk ${email}.`);
}

async function seedDemo(conn) {
  const businessId = await ensureBusiness(conn);
  const services = await ensureServices(conn, businessId);
  const counters = await ensureCounters(conn, businessId);
  const users = await ensureUsers(conn, businessId, counters);
  await ensureOperatingHours(conn, businessId);
  await seedDemoQueues(conn, businessId, services, counters, users);
  const createdBusinesses = await ensureCatalogBusinesses(conn);
  return { businessId, createdBusinesses };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isProduction = env.nodeEnv === 'production';
  const productionAdminMode = args.has('--production-admin');

  if (isProduction && !productionAdminMode) {
    console.error(
      '[seed] Ditolak: akun demo tidak boleh dijalankan saat NODE_ENV=production. ' +
        'Gunakan "node scripts/seed.js --production-admin" dengan SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD.'
    );
    process.exitCode = 1;
    await pool.end();
    return;
  }

  const conn = await pool.getConnection();
  try {
    const [tables] = await conn.query("SHOW TABLES LIKE 'businesses'");
    if (tables.length === 0) {
      throw new Error('Tabel belum dibuat. Impor database/qflow.sql terlebih dahulu.');
    }

    await conn.beginTransaction();
    if (productionAdminMode) {
      await seedProductionSuperAdmin(conn);
      await conn.commit();
      return;
    }

    const { businessId, createdBusinesses } = await seedDemo(conn);
    await conn.commit();

    console.log('');
    console.log('Seed demo selesai (KHUSUS DEVELOPMENT/DEMO). Akun demo:');
    for (const user of DEMO_CREDENTIALS) {
      console.log(`  ${user.role.padEnd(14)} ${user.email.padEnd(24)} ${user.password}`);
    }
    console.log('');
    console.log(`Business ID: ${businessId}`);
    if (createdBusinesses.length > 0) {
      console.log(`[seed] ${createdBusinesses.length} usaha katalog dibuat:`);
      for (const name of createdBusinesses) console.log(`  - ${name}`);
    } else {
      console.log('[seed] seluruh usaha katalog sudah ada');
    }
  } catch (error) {
    try {
      await conn.rollback();
    } catch (_) {
      // ignore
    }
    console.error('[seed] failed:', error.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
