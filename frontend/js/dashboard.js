(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const els = {
    date: document.getElementById('dashboard-date'),
    total: document.getElementById('stat-total'),
    waiting: document.getElementById('stat-waiting'),
    called: document.getElementById('stat-called'),
    serving: document.getElementById('stat-serving'),
    completed: document.getElementById('stat-completed'),
    avg: document.getElementById('stat-avg'),
    skipped: document.getElementById('stat-skipped'),
    cancelled: document.getElementById('stat-cancelled'),
    chart: document.getElementById('chart'),
    counters: document.getElementById('counter-list'),
    recent: document.getElementById('recent-body'),
    topServices: document.getElementById('top-services'),
    queueModal: document.getElementById('queue-modal'),
    queueForm: document.getElementById('queue-form'),
    queueAlert: document.getElementById('queue-alert'),
    queueService: document.getElementById('queue-service'),
    queueSubmit: document.getElementById('queue-submit')
  };

  let servicesLoaded = false;

  function weekdayLabel(dateString) {
    const date = UI.parseDate(dateString);
    return new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: UI.displayTimeZone() }).format(date);
  }

  function renderChart(items) {
    if (!items || items.length === 0) {
      els.chart.innerHTML = '<div class="empty-chart">Belum ada data grafik</div>';
      return;
    }
    const max = Math.max(...items.map((item) => Number(item.total) || 0), 1);
    els.chart.innerHTML = items
      .map((item) => {
        const totalHeight = Math.max(2, (Number(item.total || 0) / max) * 100);
        const completedHeight = Math.max(2, (Number(item.completed || 0) / max) * 100);
        return `
          <div class="bar-group">
            <div class="bar-stack">
              <div class="bar" style="height:${totalHeight}%" data-value="${item.total} antrean"></div>
              <div class="bar muted" style="height:${completedHeight}%" data-value="${item.completed} selesai"></div>
            </div>
            <div class="bar-label">${weekdayLabel(item.date)}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderCounters(counters) {
    if (!counters || counters.length === 0) {
      els.counters.innerHTML = '<div class="table-empty">Belum ada loket. Tambahkan loket terlebih dahulu.</div>';
      return;
    }
    els.counters.innerHTML = counters
      .map((counter) => {
        const active = counter.active_queue_code
          ? `<span class="queue-code">${UI.escapeHtml(counter.active_queue_code)}</span><div style="margin-top:4px">${UI.statusBadge(counter.active_queue_status)}</div>`
          : '<span class="badge neutral">Kosong</span>';
        return `
          <div class="list-row">
            <div class="row-icon blue">${UI.icon('monitor')}</div>
            <div class="row-main">
              <strong>${UI.escapeHtml(counter.name)}${counter.code ? ` · ${UI.escapeHtml(counter.code)}` : ''}</strong>
              <span>${counter.staff_name ? UI.escapeHtml(counter.staff_name) : 'Belum ada petugas'}</span>
            </div>
            <div class="row-side">${active}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderRecent(items) {
    if (!items || items.length === 0) {
      els.recent.innerHTML = '<tr><td colspan="5"><div class="table-empty">Belum ada antrean hari ini</div></td></tr>';
      return;
    }
    els.recent.innerHTML = items
      .map((item) => `
        <tr>
          <td><span class="queue-code">${UI.escapeHtml(item.queue_code)}</span></td>
          <td>${UI.escapeHtml(item.service_name)}</td>
          <td>${UI.statusBadge(item.status)}</td>
          <td>${item.counter_name ? UI.escapeHtml(item.counter_name) : '<span class="text-muted">-</span>'}</td>
          <td class="muted">${UI.formatTime(item.created_at)}</td>
        </tr>
      `)
      .join('');
  }

  function renderTopServices(items) {
    if (!items || items.length === 0) {
      els.topServices.innerHTML = '<div class="table-empty">Belum ada antrean hari ini</div>';
      return;
    }
    const max = Math.max(...items.map((item) => Number(item.total) || 0), 1);
    els.topServices.innerHTML = items
      .map((item) => `
        <div class="list-row">
          <div class="row-icon blue">${UI.icon('ticket')}</div>
          <div class="row-main">
            <strong>${UI.escapeHtml(item.service_name)}</strong>
            <span>${item.total} antrean</span>
            <div style="height:5px;background:#eef2f7;border-radius:999px;margin-top:6px;overflow:hidden">
              <div style="height:100%;width:${Math.max(4, (item.total / max) * 100)}%;background:#2563eb;border-radius:999px"></div>
            </div>
          </div>
          <div class="row-side"><strong>${item.total}</strong></div>
        </div>
      `)
      .join('');
  }

  function applyDashboard(data) {
    const summary = data.summary || {};
    els.total.textContent = summary.total ?? 0;
    els.waiting.textContent = summary.waiting ?? 0;
    els.called.textContent = summary.called ?? 0;
    els.serving.textContent = summary.serving ?? 0;
    els.completed.textContent = summary.completed ?? 0;
    els.skipped.textContent = summary.skipped ?? 0;
    els.cancelled.textContent = summary.cancelled ?? 0;
    els.avg.textContent = summary.avg_service_minutes
      ? `rata-rata ${summary.avg_service_minutes} menit`
      : 'rata-rata durasi -';
    els.date.textContent = `Data tanggal ${UI.formatDate(data.date)} · diperbarui ${UI.nowTimeLabel()}`;
    renderChart(data.chart);
    renderCounters(data.counters);
    renderRecent(data.recent_queues);
    renderTopServices(data.top_services);
  }

  async function loadDashboard() {
    try {
      const response = await Api.get('/reports/dashboard');
      applyDashboard(response.data);
    } catch (error) {
      if (error.status === 401 || error.status === 403) return;
      els.date.textContent = 'Gagal memuat data. Periksa koneksi ke server.';
    }
  }

  async function loadServices() {
    if (servicesLoaded) return;
    try {
      const response = await Api.get('/services?active=1');
      UI.fillSelect(els.queueService, response.data || [], 'id', (service) => `${service.name} (${service.estimated_duration} menit)`, 'Pilih layanan');
      servicesLoaded = true;
    } catch (error) {
      UI.setAlert(els.queueAlert, 'error', error.message);
    }
  }

  document.getElementById('add-queue-btn').addEventListener('click', async () => {
    UI.setAlert(els.queueAlert, 'error', '');
    UI.openModal('queue-modal');
    await loadServices();
  });

  document.getElementById('refresh-btn').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    UI.setButtonLoading(button, true, 'Memuat...');
    await loadDashboard();
    UI.setButtonLoading(button, false);
  });

  document.querySelectorAll('[data-close-modal="queue-modal"]').forEach((button) => {
    button.addEventListener('click', () => UI.closeModal('queue-modal'));
  });

  els.queueForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.queueAlert, 'error', '');
    if (!els.queueService.value) {
      UI.setAlert(els.queueAlert, 'error', 'Pilih layanan terlebih dahulu.');
      return;
    }
    const payload = UI.formToObject(els.queueForm);
    UI.setButtonLoading(els.queueSubmit, true, 'Membuat...');
    try {
      const response = await Api.post('/queues', payload);
      UI.toast(`Antrean ${response.data.queue_code} berhasil dibuat`, 'success');
      UI.closeModal('queue-modal');
      els.queueForm.reset();
      servicesLoaded = false;
      await loadDashboard();
    } catch (error) {
      UI.setAlert(els.queueAlert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.queueSubmit, false);
    }
  });

  loadServices();
  UI.startPolling(loadDashboard);
})();
