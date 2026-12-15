(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const els = {
    body: document.getElementById('counters-body'),
    reload: document.getElementById('reload-counters'),
    modal: document.getElementById('counter-modal'),
    title: document.getElementById('counter-modal-title'),
    form: document.getElementById('counter-form'),
    id: document.getElementById('counter-id'),
    name: document.getElementById('counter-name'),
    code: document.getElementById('counter-code'),
    active: document.getElementById('counter-active'),
    alert: document.getElementById('counter-alert'),
    submit: document.getElementById('counter-submit')
  };

  let counters = [];

  function render() {
    if (counters.length === 0) {
      els.body.innerHTML = '<tr><td colspan="6"><div class="table-empty">Belum ada loket. Tambahkan loket pertama Anda.</div></td></tr>';
      return;
    }
    els.body.innerHTML = counters
      .map((counter) => `
        <tr>
          <td><div class="primary">${UI.escapeHtml(counter.name)}</div></td>
          <td>${counter.code ? `<span class="queue-code">${UI.escapeHtml(counter.code)}</span>` : '<span class="text-muted">-</span>'}</td>
          <td>${counter.staff_name ? UI.escapeHtml(counter.staff_name) : '<span class="text-muted">Belum ditugaskan</span>'}</td>
          <td>${counter.active_queues ? `<span class="badge called">${counter.active_queues} aktif</span>` : '<span class="badge neutral">Kosong</span>'}</td>
          <td>${UI.activeBadge(Boolean(counter.is_active))}</td>
          <td class="text-right">
            <div class="actions" style="justify-content:flex-end">
              <button class="btn secondary sm" data-edit="${counter.id}">Edit</button>
              <button class="btn danger-soft sm" data-delete="${counter.id}">Hapus</button>
            </div>
          </td>
        </tr>
      `)
      .join('');
  }

  async function load() {
    try {
      const response = await Api.get('/counters');
      counters = response.data || [];
      render();
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="6"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  function openCreate() {
    els.title.textContent = 'Tambah Loket';
    els.form.reset();
    els.id.value = '';
    els.active.checked = true;
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('counter-modal');
  }

  function openEdit(counter) {
    els.title.textContent = 'Edit Loket';
    els.id.value = counter.id;
    els.name.value = counter.name;
    els.code.value = counter.code || '';
    els.active.checked = Boolean(counter.is_active);
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('counter-modal');
  }

  document.getElementById('add-counter-btn').addEventListener('click', openCreate);
  els.reload.addEventListener('click', load);

  els.body.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit]');
    if (editButton) {
      const counter = counters.find((item) => String(item.id) === editButton.dataset.edit);
      if (counter) openEdit(counter);
      return;
    }
    const deleteButton = event.target.closest('[data-delete]');
    if (deleteButton) {
      const counter = counters.find((item) => String(item.id) === deleteButton.dataset.delete);
      if (!counter) return;
      if (!window.confirm(`Hapus loket "${counter.name}"? Jika masih digunakan, loket akan dinonaktifkan.`)) return;
      Api.del(`/counters/${counter.id}`)
        .then((response) => {
          UI.toast(response.message, 'success');
          load();
        })
        .catch((error) => UI.toast(error.message, 'error'));
    }
  });

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');
    const payload = {
      name: els.name.value.trim(),
      code: els.code.value.trim(),
      is_active: els.active.checked
    };
    if (!payload.name) {
      UI.setAlert(els.alert, 'error', 'Nama loket wajib diisi.');
      return;
    }

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const id = els.id.value;
      const response = id ? await Api.put(`/counters/${id}`, payload) : await Api.post('/counters', payload);
      UI.toast(response.message, 'success');
      UI.closeModal('counter-modal');
      await load();
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  load();
})();
