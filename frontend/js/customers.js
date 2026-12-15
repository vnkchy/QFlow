(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;

  const isSuper = user.role === 'SUPER_ADMIN';
  const els = {
    body: document.getElementById('customers-body'),
    search: document.getElementById('search-customers'),
    reload: document.getElementById('reload-customers'),
    modal: document.getElementById('customer-modal'),
    form: document.getElementById('customer-form'),
    id: document.getElementById('customer-id'),
    name: document.getElementById('customer-name'),
    email: document.getElementById('customer-email'),
    phone: document.getElementById('customer-phone'),
    password: document.getElementById('customer-password'),
    activeWrap: document.getElementById('customer-active-wrap'),
    active: document.getElementById('customer-active'),
    alert: document.getElementById('customer-alert'),
    submit: document.getElementById('customer-submit')
  };

  let customers = [];

  if (isSuper) els.activeWrap.classList.remove('hidden');

  function render() {
    const term = els.search.value.trim().toLowerCase();
    const filtered = customers.filter((item) => {
      if (!term) return true;
      return (
        String(item.name || '').toLowerCase().includes(term) ||
        String(item.email || '').toLowerCase().includes(term) ||
        String(item.phone || '').toLowerCase().includes(term)
      );
    });

    if (filtered.length === 0) {
      els.body.innerHTML =
        '<tr><td colspan="7"><div class="table-empty">Belum ada pelanggan yang sesuai pencarian</div></td></tr>';
      return;
    }

    els.body.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td><div class="primary">${UI.escapeHtml(item.name)}</div></td>
          <td>${UI.escapeHtml(item.email)}</td>
          <td>${item.phone ? UI.escapeHtml(item.phone) : '<span class="text-muted">-</span>'}</td>
          <td><span class="badge neutral">${Number(item.queue_count || 0)}</span></td>
          <td>${item.last_queue_at ? UI.formatDateTime(item.last_queue_at) : '<span class="text-muted">-</span>'}</td>
          <td>${UI.activeBadge(Boolean(item.is_active))}</td>
          <td class="text-right">
            <button class="btn secondary sm" data-edit="${item.id}">Edit</button>
          </td>
        </tr>
      `
      )
      .join('');
  }

  async function load() {
    try {
      const response = await Api.get('/customers');
      customers = response.data || [];
      render();
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="7"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  function openEdit(item) {
    els.id.value = item.id;
    els.name.value = item.name || '';
    els.email.value = item.email || '';
    els.phone.value = item.phone || '';
    els.password.value = '';
    els.active.checked = Boolean(item.is_active);
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('customer-modal');
  }

  els.reload.addEventListener('click', load);
  els.search.addEventListener('input', render);

  els.body.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit]');
    if (!button) return;
    const item = customers.find((entry) => String(entry.id) === button.dataset.edit);
    if (item) openEdit(item);
  });

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');

    const id = els.id.value;
    const payload = {
      name: els.name.value.trim(),
      email: els.email.value.trim(),
      phone: els.phone.value.trim()
    };
    if (!payload.name || !payload.email) {
      UI.setAlert(els.alert, 'error', 'Nama dan email wajib diisi.');
      return;
    }
    if (els.password.value) {
      if (els.password.value.length < 8) {
        UI.setAlert(els.alert, 'error', 'Password baru minimal 8 karakter.');
        return;
      }
      payload.password = els.password.value;
    }
    if (isSuper) payload.is_active = els.active.checked;

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const response = await Api.put(`/customers/${id}`, payload);
      UI.toast(response.message, 'success');
      UI.closeModal('customer-modal');
      await load();
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  load();
})();
