(function () {
  const user = Auth.requireAuth(['STAFF']);
  if (!user) return;

  const hasCounter = Boolean(user.counter_id);
  const els = {
    clock: document.getElementById('staff-clock'),
    name: document.getElementById('staff-name'),
    counter: document.getElementById('staff-counter'),
    avatar: document.getElementById('staff-avatar'),
    logout: document.getElementById('staff-logout'),
    warning: document.getElementById('counter-warning'),
    eyebrow: document.getElementById('active-eyebrow'),
    code: document.getElementById('active-code'),
    service: document.getElementById('active-service'),
    customer: document.getElementById('active-customer'),
    timer: document.getElementById('active-timer'),
    timerLabel: document.getElementById('active-timer-label'),
    activeStatus: document.getElementById('active-status'),
    actions: document.getElementById('active-actions'),
    waitingCount: document.getElementById('staff-waiting-count'),
    skippedCount: document.getElementById('staff-skipped-count'),
    completedCount: document.getElementById('staff-completed-count'),
    waitingList: document.getElementById('waiting-list'),
    skippedList: document.getElementById('skipped-list'),
    servicesChips: document.getElementById('services-chips'),
    serviceFilter: document.getElementById('service-filter'),
    callNext: document.getElementById('call-next-btn'),
    walkinBtn: document.getElementById('walkin-btn'),
    walkinModal: document.getElementById('walkin-modal'),
    walkinForm: document.getElementById('walkin-form'),
    walkinAlert: document.getElementById('walkin-alert'),
    walkinService: document.getElementById('walkin-service'),
    walkinSubmit: document.getElementById('walkin-submit')
  };

  let activeQueue = null;
  let waiting = [];
  let skipped = [];
  let services = [];
  let actionBusy = false;

  els.name.textContent = user.name;
  els.counter.textContent = user.counter_name || 'Belum ada loket';
  els.avatar.textContent = UI.initials(user.name);

  if (!hasCounter) {
    UI.setAlert(
      els.warning,
      'warning',
      'Anda belum ditugaskan ke loket. Hubungi admin usaha untuk penugasan loket sebelum memanggil antrean.'
    );
  }

  function clock() {
    els.clock.textContent = UI.nowTimeLabel();
  }

  function parseDate(value) {
    if (!value) return null;
    return new Date(String(value).replace(' ', 'T'));
  }

  function formatCountdown(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function updateTimer() {
    if (!activeQueue) {
      els.timer.textContent = '--:--';
      els.timer.classList.remove('expired');
      els.timerLabel.textContent = 'Menunggu antrean';
      return;
    }

    if (activeQueue.status === 'CALLED') {
      const expires = parseDate(activeQueue.call_expires_at);
      const remaining = expires ? (expires.getTime() - Date.now()) / 1000 : 0;
      els.timer.textContent = formatCountdown(remaining);
      els.timer.classList.toggle('expired', remaining <= 0);
      if (remaining <= 0) {
        els.timerLabel.textContent = 'Waktu panggil habis';
      } else if (Number(activeQueue.requeue_count) > 0) {
        els.timerLabel.textContent = 'Panggilan antrean terlewat';
      } else if (Number(activeQueue.recall_count) > 0) {
        els.timerLabel.textContent = 'Sisa waktu pemanggilan ulang';
      } else {
        els.timerLabel.textContent = 'Sisa waktu panggilan';
      }
      return;
    }

    if (activeQueue.status === 'SERVING') {
      const start = parseDate(activeQueue.serving_at);
      const elapsed = start ? (Date.now() - start.getTime()) / 1000 : 0;
      els.timer.textContent = formatCountdown(elapsed);
      els.timer.classList.remove('expired');
      els.timerLabel.textContent = 'Durasi pelayanan';
      return;
    }

    els.timer.textContent = '--:--';
    els.timerLabel.textContent = 'Menunggu antrean';
  }

  function renderActive() {
    if (!activeQueue) {
      els.eyebrow.textContent = 'Siap Melayani';
      els.code.textContent = '---';
      els.service.textContent = 'Belum ada antrean aktif';
      els.customer.textContent = hasCounter ? 'Tekan Panggil Berikutnya untuk memulai' : 'Loket belum ditugaskan';
      els.activeStatus.innerHTML = '';
      els.actions.innerHTML = `
        <button class="btn white" data-action="call-next" ${!hasCounter || waiting.length === 0 ? 'disabled' : ''}>
          ${UI.icon('megaphone')} Panggil Berikutnya
        </button>
        <button class="btn outline" data-action="refresh">${UI.icon('refresh')} Muat Ulang</button>
      `;
      updateTimer();
      return;
    }

    const isCalled = activeQueue.status === 'CALLED';
    const isRequeued = Number(activeQueue.requeue_count) > 0;
    const recallUsed = Number(activeQueue.recall_count) > 0 || isRequeued;
    const customer = activeQueue.customer_name || activeQueue.customer_user_name || 'Pelanggan';

    els.eyebrow.textContent = isCalled
      ? (isRequeued ? 'Memanggil Antrean Terlewat' : 'Sedang Dipanggil')
      : 'Sedang Dilayani';
    els.code.textContent = activeQueue.queue_code;
    els.service.textContent = `${activeQueue.service_name} · ${activeQueue.counter_name || 'Loket'}`;
    els.customer.textContent = customer;
    els.activeStatus.innerHTML = UI.statusBadge(activeQueue.status);

    if (isCalled) {
      els.actions.innerHTML = `
        <button class="btn white" data-action="recall" ${recallUsed ? 'disabled' : ''}>${UI.icon('megaphone')} Panggil Ulang</button>
        <button class="btn success" data-action="start">${UI.icon('play')} Mulai Pelayanan</button>
        <button class="btn ${isRequeued ? 'danger' : 'warn'}" data-action="skip">${UI.icon(isRequeued ? 'ban' : 'skip')} ${isRequeued ? 'Batalkan (Tidak Hadir)' : 'Lewati Antrean'}</button>
        <button class="btn outline" data-action="refresh">${UI.icon('refresh')}</button>
      `;
    } else {
      els.actions.innerHTML = `
        <button class="btn success" data-action="complete">${UI.icon('check')} Selesaikan Pelayanan</button>
        <button class="btn outline" data-action="refresh">${UI.icon('refresh')}</button>
      `;
    }
    updateTimer();
  }

  function renderWaiting() {
    const filter = els.serviceFilter.value;
    const visible = filter ? waiting.filter((item) => String(item.service_id) === String(filter)) : waiting;

    els.callNext.disabled = !hasCounter || Boolean(activeQueue) || visible.length === 0;

    if (visible.length === 0) {
      els.waitingList.innerHTML = `<div class="table-empty">${filter ? 'Tidak ada antrean menunggu untuk layanan ini' : 'Belum ada antrean menunggu'}</div>`;
      return;
    }

    els.waitingList.innerHTML = visible
      .map((item) => `
        <div class="list-row">
          <div class="position ${Number(item.position) === 1 ? 'first' : ''}">#${item.position ?? '-'}</div>
          <div class="row-main">
            <strong><span class="queue-code">${UI.escapeHtml(item.queue_code)}</span> · ${UI.escapeHtml(item.service_name)}</strong>
            <span>${UI.escapeHtml(item.customer_name || item.customer_user_name || 'Pelanggan')} · diambil ${UI.formatTime(item.created_at)} · estimasi ${item.estimated_wait_minutes ?? 0} mnt</span>
          </div>
          <button class="btn secondary sm" data-call="${item.id}" ${!hasCounter || activeQueue ? 'disabled' : ''}>Panggil</button>
        </div>
      `)
      .join('');
  }

  function renderSkipped() {
    if (skipped.length === 0) {
      els.skippedList.innerHTML = '<div class="table-empty">Tidak ada antrean terlewat</div>';
      return;
    }
    const regularRemaining = waiting.length > 0;
    els.skippedList.innerHTML = skipped
      .map((item) => {
        const requeueUsed = Number(item.requeue_count) > 0;
        const disabled = !hasCounter || Boolean(activeQueue) || regularRemaining || requeueUsed;
        const reason = requeueUsed
          ? 'Sudah dipanggil ulang'
          : regularRemaining
            ? 'Selesaikan antrean reguler terlebih dahulu'
            : !hasCounter
              ? 'Loket belum ditugaskan'
              : activeQueue
                ? 'Selesaikan antrean aktif terlebih dahulu'
                : '';
        return `
          <div class="list-row">
            <div class="row-icon amber">${UI.icon('skip')}</div>
            <div class="row-main">
              <strong><span class="queue-code">${UI.escapeHtml(item.queue_code)}</span> · ${UI.escapeHtml(item.service_name)}</strong>
              <span>${UI.escapeHtml(item.customer_name || item.customer_user_name || 'Pelanggan')} · dilewati ${UI.formatTime(item.skipped_at)}${requeueUsed ? ' · sudah dipanggil ulang' : ''}</span>
            </div>
            <div class="actions">
              <button class="btn secondary sm" data-requeue="${item.id}" ${disabled ? 'disabled' : ''} title="${UI.escapeHtml(reason)}">Panggil Terlewat</button>
              <button class="btn danger-soft sm" data-cancel="${item.id}">Batalkan</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderServices() {
    if (services.length === 0) {
      els.servicesChips.innerHTML = '<span class="text-muted">Belum ada layanan aktif</span>';
      return;
    }
    els.servicesChips.innerHTML = services
      .map((service) => `<span class="chip">${UI.escapeHtml(service.name)} · ${service.estimated_duration} mnt</span>`)
      .join('');
  }

  async function loadServices() {
    try {
      const response = await Api.get('/services?active=1');
      services = response.data || [];
      UI.fillSelect(els.serviceFilter, services, 'id', 'name', 'Semua layanan');
      UI.fillSelect(els.walkinService, services, 'id', (service) => `${service.name} (${service.estimated_duration} menit)`, 'Pilih layanan');
      renderServices();
    } catch (error) {
      els.servicesChips.innerHTML = `<span class="text-muted">${UI.escapeHtml(error.message)}</span>`;
    }
  }

  async function loadAll() {
    try {
      const requests = [
        Api.get('/queues?status=WAITING&order=asc&limit=100'),
        Api.get('/queues?status=SKIPPED&order=asc&limit=50'),
        Api.get('/reports/dashboard')
      ];
      if (hasCounter) {
        requests.push(Api.get(`/queues?status=CALLED,SERVING&counter_id=${user.counter_id}&limit=5`));
      }
      const [waitingResponse, skippedResponse, dashboardResponse, activeResponse] = await Promise.all(requests);
      waiting = waitingResponse.data.items || [];
      skipped = skippedResponse.data.items || [];
      const activeItems = activeResponse?.data?.items || [];
      activeQueue = activeItems.find((item) => item.status === 'SERVING') || activeItems[0] || null;

      const summary = dashboardResponse.data.summary || {};
      els.completedCount.textContent = summary.completed ?? 0;
      els.waitingCount.textContent = summary.waiting ?? waiting.length;
      els.skippedCount.textContent = summary.skipped ?? skipped.length;

      renderActive();
      renderWaiting();
      renderSkipped();
    } catch (error) {
      if (error.status === 401) return;
      els.waitingList.innerHTML = `<div class="table-empty">${UI.escapeHtml(error.message)}</div>`;
    }
  }

  async function runAction(button, callback, loadingText = 'Memproses...') {
    if (actionBusy) return;
    actionBusy = true;
    UI.setButtonLoading(button, true, loadingText);
    try {
      const response = await callback();
      if (response?.message) UI.toast(response.message, 'success');
      await loadAll();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.setButtonLoading(button, false);
      actionBusy = false;
    }
  }

  async function callNext(button) {
    if (!hasCounter) {
      UI.toast('Anda belum ditugaskan ke loket.', 'error');
      return;
    }
    const payload = {};
    if (els.serviceFilter.value) payload.service_id = Number(els.serviceFilter.value);
    await runAction(button, () => Api.post('/queues/call-next', payload), 'Memanggil...');
  }

  els.actions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'refresh') {
      loadAll();
      return;
    }
    if (action === 'call-next') {
      callNext(button);
      return;
    }
    if (!activeQueue) return;

    if (action === 'recall') {
      runAction(button, () => Api.post(`/queues/${activeQueue.id}/recall`), 'Memanggil ulang...');
    } else if (action === 'start') {
      runAction(button, () => Api.post(`/queues/${activeQueue.id}/start`), 'Memulai...');
    } else if (action === 'complete') {
      if (!window.confirm(`Selesaikan pelayanan ${activeQueue.queue_code}?`)) return;
      runAction(button, () => Api.post(`/queues/${activeQueue.id}/complete`), 'Menyelesaikan...');
    } else if (action === 'skip') {
      const isRequeued = Number(activeQueue.requeue_count) > 0;
      const message = isRequeued
        ? `Batalkan antrean ${activeQueue.queue_code} karena pelanggan tetap tidak hadir?`
        : `Lewati antrean ${activeQueue.queue_code}? Pelanggan dapat dipanggil kembali setelah antrean reguler selesai.`;
      if (!window.confirm(message)) return;
      runAction(button, () => Api.post(`/queues/${activeQueue.id}/skip`), 'Memproses...');
    }
  });

  els.callNext.addEventListener('click', () => callNext(els.callNext));

  els.serviceFilter.addEventListener('change', () => {
    renderWaiting();
    els.callNext.disabled = !hasCounter || Boolean(activeQueue) || (els.serviceFilter.value
      ? waiting.filter((item) => String(item.service_id) === els.serviceFilter.value).length === 0
      : waiting.length === 0);
  });

  els.waitingList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-call]');
    if (!button) return;
    runAction(button, () => Api.post(`/queues/${button.dataset.call}/call`), 'Memanggil...');
  });

  els.skippedList.addEventListener('click', (event) => {
    const requeueButton = event.target.closest('[data-requeue]');
    if (requeueButton) {
      runAction(requeueButton, () => Api.post(`/queues/${requeueButton.dataset.requeue}/requeue`), 'Memanggil...');
      return;
    }
    const cancelButton = event.target.closest('[data-cancel]');
    if (cancelButton) {
      if (!window.confirm('Batalkan antrean terlewat ini?')) return;
      runAction(cancelButton, () => Api.post(`/queues/${cancelButton.dataset.cancel}/cancel`, { reason: 'Dibatalkan petugas' }), 'Membatalkan...');
    }
  });

  els.walkinBtn.addEventListener('click', () => {
    UI.setAlert(els.walkinAlert, 'error', '');
    els.walkinForm.reset();
    UI.openModal('walkin-modal');
  });

  els.walkinForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.walkinAlert, 'error', '');
    if (!els.walkinService.value) {
      UI.setAlert(els.walkinAlert, 'error', 'Pilih layanan terlebih dahulu.');
      return;
    }
    UI.setButtonLoading(els.walkinSubmit, true, 'Membuat...');
    try {
      const response = await Api.post('/queues', UI.formToObject(els.walkinForm));
      UI.toast(`Antrean ${response.data.queue_code} berhasil dibuat`, 'success');
      UI.closeModal('walkin-modal');
      await loadAll();
    } catch (error) {
      UI.setAlert(els.walkinAlert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.walkinSubmit, false);
    }
  });

  els.logout.addEventListener('click', async () => {
    try {
      await Api.post('/auth/logout');
    } catch (error) {
      // ignore
    }
    Auth.clear();
    window.location.href = '/login.html';
  });

  clock();
  setInterval(clock, 1000);
  setInterval(updateTimer, 1000);
  loadServices();
  UI.startPolling(async () => {
    if (!actionBusy) await loadAll();
  });
})();
