(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const els = {
    body: document.getElementById('queues-body'),
    date: document.getElementById('filter-date'),
    service: document.getElementById('filter-service'),
    status: document.getElementById('filter-status'),
    search: document.getElementById('filter-search'),
    allDates: document.getElementById('filter-all'),
    apply: document.getElementById('apply-filter'),
    prev: document.getElementById('prev-page'),
    next: document.getElementById('next-page'),
    pageInfo: document.getElementById('pagination-info'),
    detailModal: document.getElementById('detail-modal'),
    detailTitle: document.getElementById('detail-title'),
    detailSubtitle: document.getElementById('detail-subtitle'),
    detailStatus: document.getElementById('detail-status'),
    detailGrid: document.getElementById('detail-grid'),
    detailTimeline: document.getElementById('detail-timeline'),
    detailCancel: document.getElementById('detail-cancel'),
    queueModal: document.getElementById('queue-modal'),
    queueForm: document.getElementById('queue-form'),
    queueAlert: document.getElementById('queue-alert'),
    queueService: document.getElementById('queue-service'),
    queueSubmit: document.getElementById('queue-submit')
  };

  const state = { page: 1, limit: 20, totalPages: 1, selectedQueue: null, servicesLoaded: false };

  els.date.value = UI.todayString();

  function buildQuery() {
    const params = new URLSearchParams();
    if (!els.allDates.checked && els.date.value) params.set('date', els.date.value);
    if (els.allDates.checked) params.set('all', '1');
    if (els.service.value) params.set('service_id', els.service.value);
    if (els.status.value) params.set('status', els.status.value);
    if (els.search.value.trim()) params.set('search', els.search.value.trim());
    params.set('page', String(state.page));
    params.set('limit', String(state.limit));
    return params.toString();
  }

  function customerName(item) {
    return item.customer_name || item.customer_user_name || '-';
  }

  function renderRows(items) {
    if (items.length === 0) {
      els.body.innerHTML = '<tr><td colspan="8"><div class="table-empty">Tidak ada antrean pada filter ini</div></td></tr>';
      return;
    }
    els.body.innerHTML = items
      .map((item) => {
        const position = item.status === 'WAITING'
          ? `<span class="badge waiting">#${item.position ?? '-'}</span> <span class="text-muted">~${item.estimated_wait_minutes ?? 0} mnt</span>`
          : '<span class="text-muted">-</span>';
        return `
          <tr>
            <td><span class="queue-code">${UI.escapeHtml(item.queue_code)}</span></td>
            <td>${UI.escapeHtml(item.service_name)}</td>
            <td>
              <div class="primary">${UI.escapeHtml(customerName(item))}</div>
              ${item.customer_phone ? `<div class="muted">${UI.escapeHtml(item.customer_phone)}</div>` : ''}
            </td>
            <td>${item.counter_name ? UI.escapeHtml(item.counter_name) : '<span class="text-muted">-</span>'}</td>
            <td>${UI.statusBadge(item.status)}</td>
            <td>${position}</td>
            <td class="muted">${UI.formatTime(item.created_at)}</td>
            <td class="text-right">
              <button class="btn secondary sm" data-detail="${item.id}">Detail</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderPagination(pagination) {
    state.totalPages = pagination.total_pages || 1;
    els.pageInfo.textContent = `Halaman ${pagination.page} dari ${Math.max(1, pagination.total_pages)} · ${pagination.total} antrean`;
    els.prev.disabled = pagination.page <= 1;
    els.next.disabled = pagination.page >= Math.max(1, pagination.total_pages);
  }

  async function load() {
    try {
      const response = await Api.get(`/queues?${buildQuery()}`);
      renderRows(response.data.items || []);
      renderPagination(response.data.pagination);
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="8"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  async function loadServices() {
    if (state.servicesLoaded) return;
    try {
      const response = await Api.get('/services');
      const services = response.data || [];
      UI.fillSelect(els.service, services, 'id', 'name', 'Semua layanan');
      UI.fillSelect(els.queueService, services.filter((item) => item.is_active), 'id', (item) => `${item.name} (${item.estimated_duration} menit)`, 'Pilih layanan');
      state.servicesLoaded = true;
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  function detailItem(label, value) {
    return `<div class="detail-item"><span>${UI.escapeHtml(label)}</span><strong>${value}</strong></div>`;
  }

  async function openDetail(id) {
    try {
      const response = await Api.get(`/queues/${id}`);
      const queue = response.data;
      state.selectedQueue = queue;

      els.detailTitle.innerHTML = `Antrean <span class="queue-code">${UI.escapeHtml(queue.queue_code)}</span>`;
      els.detailSubtitle.textContent = `${queue.service_name} · ${UI.formatDate(queue.queue_date)}`;
      els.detailStatus.innerHTML = `${UI.statusBadge(queue.status)} ${queue.is_call_expired ? '<span class="badge cancelled">Waktu panggil habis</span>' : ''}`;

      els.detailGrid.innerHTML = [
        detailItem('Layanan', UI.escapeHtml(queue.service_name)),
        detailItem('Tanggal', UI.formatDate(queue.queue_date)),
        detailItem('Pelanggan', UI.escapeHtml(customerName(queue))),
        detailItem('No. Telepon', queue.customer_phone ? UI.escapeHtml(queue.customer_phone) : '-'),
        detailItem('Loket', queue.counter_name ? UI.escapeHtml(queue.counter_name) : '-'),
        detailItem('Petugas', queue.handled_by_name ? UI.escapeHtml(queue.handled_by_name) : '-'),
        detailItem('Posisi Antrean', queue.status === 'WAITING' ? `#${queue.position ?? '-'}` : '-'),
        detailItem('Estimasi Tunggu', queue.status === 'WAITING' ? `${queue.estimated_wait_minutes ?? 0} menit` : '-'),
        detailItem('Dibuat', UI.formatDateTime(queue.created_at)),
        detailItem('Dipanggil', UI.formatDateTime(queue.called_at)),
        detailItem('Mulai Dilayani', UI.formatDateTime(queue.serving_at)),
        detailItem('Selesai', UI.formatDateTime(queue.completed_at)),
        detailItem('Pemanggilan Ulang', String(queue.recall_count || 0)),
        detailItem('Dilewati', String(queue.skip_count || 0))
      ].join('');

      const histories = queue.histories || [];
      els.detailTimeline.innerHTML = histories.length === 0
        ? '<li><strong>Belum ada riwayat</strong></li>'
        : histories.map((history) => `
            <li>
              <strong>${UI.escapeHtml(history.action)} → ${UI.statusLabel(history.to_status)}</strong>
              <span>${UI.formatDateTime(history.created_at)}${history.performed_by_name ? ` · ${UI.escapeHtml(history.performed_by_name)}` : ''}</span>
              ${history.notes ? `<p>${UI.escapeHtml(history.notes)}</p>` : ''}
            </li>
          `).join('');

      const cancellable = ['WAITING', 'CALLED', 'SKIPPED'].includes(queue.status);
      els.detailCancel.classList.toggle('hidden', !cancellable);
      UI.openModal('detail-modal');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  document.getElementById('apply-filter').addEventListener('click', () => {
    state.page = 1;
    load();
  });

  els.allDates.addEventListener('change', () => {
    els.date.disabled = els.allDates.checked;
    state.page = 1;
    load();
  });

  els.search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      state.page = 1;
      load();
    }
  });

  els.service.addEventListener('change', () => {
    state.page = 1;
    load();
  });
  els.status.addEventListener('change', () => {
    state.page = 1;
    load();
  });

  els.prev.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      load();
    }
  });
  els.next.addEventListener('click', () => {
    if (state.page < state.totalPages) {
      state.page += 1;
      load();
    }
  });

  els.body.addEventListener('click', (event) => {
    const button = event.target.closest('[data-detail]');
    if (button) openDetail(button.dataset.detail);
  });

  els.detailCancel.addEventListener('click', async () => {
    const queue = state.selectedQueue;
    if (!queue) return;
    if (!window.confirm(`Batalkan antrean ${queue.queue_code}?`)) return;
    UI.setButtonLoading(els.detailCancel, true, 'Membatalkan...');
    try {
      const response = await Api.post(`/queues/${queue.id}/cancel`, { reason: 'Dibatalkan oleh admin' });
      UI.toast(response.message, 'success');
      UI.closeModal('detail-modal');
      load();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.setButtonLoading(els.detailCancel, false);
    }
  });

  document.getElementById('add-queue-btn').addEventListener('click', async () => {
    await loadServices();
    UI.setAlert(els.queueAlert, 'error', '');
    UI.openModal('queue-modal');
  });

  els.queueForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.queueAlert, 'error', '');
    if (!els.queueService.value) {
      UI.setAlert(els.queueAlert, 'error', 'Pilih layanan terlebih dahulu.');
      return;
    }
    UI.setButtonLoading(els.queueSubmit, true, 'Membuat...');
    try {
      const response = await Api.post('/queues', UI.formToObject(els.queueForm));
      UI.toast(`Antrean ${response.data.queue_code} berhasil dibuat`, 'success');
      UI.closeModal('queue-modal');
      els.queueForm.reset();
      state.page = 1;
      load();
    } catch (error) {
      UI.setAlert(els.queueAlert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.queueSubmit, false);
    }
  });

  loadServices();
  UI.startPolling(async () => {
    if (document.getElementById('detail-modal').hidden) {
      await load();
    }
  });
})();
