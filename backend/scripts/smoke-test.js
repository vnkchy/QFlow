const BASE_URL = process.env.QFLOW_BASE_URL || 'http://127.0.0.1:3000';

const results = [];

function pass(label, detail = '') {
  results.push({ ok: true, label, detail });
  console.log(`PASS  ${label}${detail ? ` - ${detail}` : ''}`);
}

function fail(label, detail = '') {
  results.push({ ok: false, label, detail });
  console.log(`FAIL  ${label}${detail ? ` - ${detail}` : ''}`);
}

function assert(condition, label, detail = '') {
  if (!condition) throw new Error(`${label}${detail ? `: ${detail}` : ''}`);
}

async function request(method, path, { token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  return { status: response.status, ok: response.ok, data };
}

async function api(method, path, options = {}) {
  const response = await request(method, path, options);
  if (!response.ok) {
    throw new Error(`${method} ${path} gagal (${response.status}): ${response.data?.message || 'respons tidak valid'}`);
  }
  return response.data?.data;
}

async function login(email, password) {
  const data = await api('POST', '/api/auth/login', { body: { email, password } });
  assert(data?.token, 'Login tidak mengembalikan token', email);
  return data;
}

async function checkPage(path) {
  const response = await request('GET', path);
  assert(response.status === 200, `Halaman ${path} tidak dapat diakses`, `status ${response.status}`);
  pass(`Halaman ${path}`, `HTTP ${response.status}`);
}

async function releaseStaffCounter(staff) {
  const active = await api(
    'GET',
    `/api/queues?status=CALLED,SERVING&counter_id=${staff.user.counter_id}&limit=20`,
    { token: staff.token }
  );
  const items = Array.isArray(active.items) ? active.items : [];

  for (const queue of items) {
    if (queue.status === 'SERVING') {
      await api('POST', `/api/queues/${queue.id}/complete`, { token: staff.token, body: {} });
    } else if (queue.status === 'CALLED') {
      await api('POST', `/api/queues/${queue.id}/cancel`, { token: staff.token, body: {} });
    }
  }

  if (items.length > 0) {
    pass('Bersihkan antrean aktif loket', `${items.length} antrean`);
  }
}

async function main() {
  console.log(`QFlow smoke test: ${BASE_URL}\n`);

  const health = await request('GET', '/api/health');
  assert(health.ok && health.data?.success !== false, 'Health check gagal', `status ${health.status}`);
  pass('Health check', `HTTP ${health.status}`);

  const publicBusinesses = await api('GET', '/api/public/businesses');
  assert(Array.isArray(publicBusinesses) && publicBusinesses.length > 0, 'Tidak ada usaha publik');
  pass('Public businesses', `${publicBusinesses.length} usaha`);

  const staff = await login('staff1@qflow.test', 'Staff123!');
  assert(staff.user.role === 'STAFF', 'Akun demo bukan STAFF', staff.user.role);
  assert(staff.user.counter_id, 'Staff demo belum memiliki loket');
  pass('Login staff', `${staff.user.name} / loket ${staff.user.counter_id}`);
  await releaseStaffCounter(staff);

  const services = await api('GET', '/api/services?active=1', { token: staff.token });
  assert(Array.isArray(services) && services.length > 0, 'Tidak ada layanan aktif');
  const service = services[0];
  assert(
    services.every((item) => Object.prototype.hasOwnProperty.call(item, 'price')),
    'Daftar layanan tidak menyertakan field price'
  );
  pass('Daftar layanan aktif', `${services.length} layanan, field price tersedia`);

  const dashboard = await api('GET', '/api/reports/dashboard', { token: staff.token });
  assert(dashboard?.summary, 'Dashboard tidak mengembalikan summary');
  assert(Number.isFinite(Number(dashboard.summary.waiting)), 'Summary waiting tidak valid');
  pass('Dashboard staff', `menunggu ${dashboard.summary.waiting}, selesai ${dashboard.summary.completed}`);

  const firstQueue = await api('POST', '/api/queues', {
    token: staff.token,
    body: { service_id: service.id, customer_name: 'Smoke Test Flow', customer_phone: '0800000000' }
  });
  assert(firstQueue?.id && firstQueue?.queue_code, 'Antrean pertama tidak berhasil dibuat');
  assert(firstQueue.status === 'WAITING', 'Status antrean baru bukan WAITING', firstQueue.status);
  pass('Buat antrean walk-in', `${firstQueue.queue_code} (${firstQueue.status})`);

  const called = await api('POST', `/api/queues/${firstQueue.id}/call`, { token: staff.token, body: {} });
  assert(called.status === 'CALLED', 'Antrean tidak berubah ke CALLED', called.status);
  assert(Number(called.counter_id) === Number(staff.user.counter_id), 'Antrean dipanggil ke loket yang salah');
  pass('Panggil antrean', `${called.queue_code} -> ${called.status}`);

  const active = await api(
    'GET',
    `/api/queues?status=CALLED,SERVING&counter_id=${staff.user.counter_id}&limit=10`,
    { token: staff.token }
  );
  assert(
    Array.isArray(active.items) && active.items.some((item) => Number(item.id) === Number(firstQueue.id)),
    'Antrean aktif tidak muncul pada daftar loket'
  );
  pass('Daftar antrean aktif', `${active.items.length} antrean`);

  const started = await api('POST', `/api/queues/${firstQueue.id}/start`, { token: staff.token, body: {} });
  assert(started.status === 'SERVING', 'Antrean tidak berubah ke SERVING', started.status);
  pass('Mulai pelayanan', `${started.queue_code} -> ${started.status}`);

  const completed = await api('POST', `/api/queues/${firstQueue.id}/complete`, { token: staff.token, body: {} });
  assert(completed.status === 'COMPLETED', 'Antrean tidak berubah ke COMPLETED', completed.status);
  pass('Selesaikan pelayanan', `${completed.queue_code} -> ${completed.status}`);

  const secondQueue = await api('POST', '/api/queues', {
    token: staff.token,
    body: { service_id: service.id, customer_name: 'Smoke Test Skip' }
  });
  assert(secondQueue?.id, 'Antrean kedua tidak berhasil dibuat');
  pass('Buat antrean uji skip', `${secondQueue.queue_code}`);

  const secondCalled = await api('POST', `/api/queues/${secondQueue.id}/call`, { token: staff.token, body: {} });
  assert(secondCalled.status === 'CALLED', 'Antrean kedua tidak berubah ke CALLED', secondCalled.status);

  const skipped = await api('POST', `/api/queues/${secondQueue.id}/skip`, { token: staff.token, body: {} });
  assert(skipped.status === 'SKIPPED', 'Antrean tidak berubah ke SKIPPED', skipped.status);
  pass('Lewati antrean', `${skipped.queue_code} -> ${skipped.status}`);

  const requeued = await api('POST', `/api/queues/${secondQueue.id}/requeue`, { token: staff.token, body: {} });
  assert(requeued.status === 'CALLED', 'Antrean terlewat tidak berhasil dipanggil ulang', requeued.status);
  assert(Number(requeued.requeue_count) === 1, 'requeue_count tidak bertambah');
  pass('Panggil antrean terlewat', `${requeued.queue_code} -> ${requeued.status}`);

  const cancelled = await api('POST', `/api/queues/${secondQueue.id}/skip`, { token: staff.token, body: {} });
  assert(cancelled.status === 'CANCELLED', 'Antrean terlewat tidak dibatalkan setelah tidak hadir', cancelled.status);
  pass('Batalkan setelah panggil ulang', `${cancelled.queue_code} -> ${cancelled.status}`);

  const admin = await login('admin@qflow.test', 'Admin123!');
  assert(admin.user.role === 'BUSINESS_ADMIN', 'Akun admin bukan BUSINESS_ADMIN', admin.user.role);
  const adminDashboard = await api('GET', '/api/reports/dashboard', { token: admin.token });
  assert(adminDashboard?.summary, 'Dashboard admin tidak mengembalikan summary');
  pass('Login admin usaha', `${admin.user.name} / ${admin.user.business_name}`);

  const account = await api('PUT', '/api/auth/account', {
    token: admin.token,
    body: { name: admin.user.name, email: admin.user.email, phone: admin.user.phone || '' }
  });
  assert(account?.user?.email === admin.user.email, 'Ubah akun sendiri tidak mengembalikan email yang sama');
  pass('Ubah akun sendiri', account.user.email);

  const customers = await api('GET', '/api/customers', { token: admin.token });
  assert(
    Array.isArray(customers) && customers.every((customer) => customer.role === 'CUSTOMER'),
    'Daftar pelanggan admin tidak valid'
  );
  pass('Daftar pelanggan admin', `${customers.length} pelanggan`);

  const superAdmin = await login('superadmin@qflow.test', 'Super123!');
  assert(superAdmin.user.role === 'SUPER_ADMIN', 'Akun super admin tidak valid', superAdmin.user.role);
  const businesses = await api('GET', '/api/businesses', { token: superAdmin.token });
  assert(Array.isArray(businesses) && businesses.length > 0, 'Daftar usaha super admin kosong');
  assert(
    businesses.every((business) => Number.isFinite(Number(business.service_count))),
    'Daftar usaha tidak mengembalikan jumlah layanan'
  );
  pass('Login super admin', `${businesses.length} usaha terdaftar`);

  await checkPage('/login.html');
  await checkPage('/staff/');
  await checkPage('/admin/businesses.html');
  await checkPage('/admin/dashboard.html');
  await checkPage('/admin/account.html');
  await checkPage('/admin/customers.html');

  const failed = results.filter((item) => !item.ok).length;
  console.log(`\nSelesai: ${results.length - failed} lulus, ${failed} gagal.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  fail('Smoke test', error.message);
  const failed = results.filter((item) => !item.ok).length;
  console.log(`\nSelesai: ${results.length - failed} lulus, ${failed} gagal.`);
  process.exitCode = 1;
});
