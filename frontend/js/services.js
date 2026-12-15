(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const els = {
    body: document.getElementById('services-body'),
    search: document.getElementById('search-service'),
    reload: document.getElementById('reload-services'),
    modal: document.getElementById('service-modal'),
    title: document.getElementById('service-modal-title'),
    form: document.getElementById('service-form'),
    id: document.getElementById('service-id'),
    name: document.getElementById('service-name'),
    prefix: document.getElementById('service-prefix'),
    duration: document.getElementById('service-duration'),
    price: document.getElementById('service-price'),
    description: document.getElementById('service-description'),
    active: document.getElementById('service-active'),
    alert: document.getElementById('service-alert'),
    submit: document.getElementById('service-submit')
  };

  let services = [];

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') {
      return '<span class="text-muted">Belum diatur</span>';
    }
    const number = Number(value);
    if (!Number.isFinite(number)) return '<span class="text-muted">-</span>';
    if (number === 0) return 'Gratis';
    return `Rp ${number.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;
  }

  function render() {
    const term = els.search.value.trim().toLowerCase();
    const filtered = services.filter((service) => !term || service.name.toLowerCase().includes(term));
    if (filtered.length === 0) {
      els.body.innerHTML = `<tr><td colspan="7"><div class="table-empty">${term ? 'Layanan tidak ditemukan' : 'Belum ada layanan. Tambahkan layanan pertama Anda.'}</div></td></tr>`;
      return;
    }
    els.body.innerHTML = filtered
      .map((service) => `
        <tr>
          <td>
            <div class="primary">${UI.escapeHtml(service.name)}</div>
            <div class="muted">${UI.escapeHtml(service.description || 'Tanpa deskripsi')}</div>
          </td>
          <td><span class="queue-code">${UI.escapeHtml(service.prefix || 'A')}</span></td>
          <td>${formatPrice(service.price)}</td>
          <td>${service.estimated_duration} menit</td>
          <td>${service.today_queues ?? 0}</td>
          <td>${UI.activeBadge(Boolean(service.is_active))}</td>
          <td class="text-right">
            <div class="actions" style="justify-content:flex-end">
              <button class="btn secondary sm" data-edit="${service.id}">Edit</button>
              <button class="btn danger-soft sm" data-delete="${service.id}">Hapus</button>
            </div>
          </td>
        </tr>
      `)
      .join('');
  }

  async function load() {
    try {
      const response = await Api.get('/services');
      services = response.data || [];
      render();
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="7"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  function openCreate() {
    els.title.textContent = 'Tambah Layanan';
    els.form.reset();
    els.id.value = '';
    els.duration.value = 15;
    els.price.value = '';
    els.prefix.value = '';
    els.active.checked = true;
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('service-modal');
  }

  function openEdit(service) {
    els.title.textContent = 'Edit Layanan';
    els.id.value = service.id;
    els.name.value = service.name;
    els.prefix.value = service.prefix || '';
    els.duration.value = service.estimated_duration;
    els.price.value = service.price === null || service.price === undefined ? '' : service.price;
    els.description.value = service.description || '';
    els.active.checked = Boolean(service.is_active);
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('service-modal');
  }

  document.getElementById('add-service-btn').addEventListener('click', openCreate);
  els.reload.addEventListener('click', load);
  els.search.addEventListener('input', render);

  els.body.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit]');
    if (editButton) {
      const service = services.find((item) => String(item.id) === editButton.dataset.edit);
      if (service) openEdit(service);
      return;
    }
    const deleteButton = event.target.closest('[data-delete]');
    if (deleteButton) {
      const service = services.find((item) => String(item.id) === deleteButton.dataset.delete);
      if (!service) return;
      if (!window.confirm(`Hapus layanan "${service.name}"? Jika sudah memiliki riwayat antrean, layanan akan dinonaktifkan.`)) return;
      Api.del(`/services/${service.id}`)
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
    const priceText = els.price.value.trim();
    const payload = {
      name: els.name.value.trim(),
      prefix: els.prefix.value.trim(),
      price: priceText === '' ? null : Number(priceText),
      estimated_duration: Number(els.duration.value),
      description: els.description.value.trim(),
      is_active: els.active.checked
    };
    if (!payload.name) {
      UI.setAlert(els.alert, 'error', 'Nama layanan wajib diisi.');
      return;
    }
    if (!payload.estimated_duration || payload.estimated_duration < 1) {
      UI.setAlert(els.alert, 'error', 'Estimasi durasi minimal 1 menit.');
      return;
    }
    if (payload.price !== null && (!Number.isFinite(payload.price) || payload.price < 0)) {
      UI.setAlert(els.alert, 'error', 'Harga harus berupa angka 0 atau lebih.');
      return;
    }

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const id = els.id.value;
      const response = id ? await Api.put(`/services/${id}`, payload) : await Api.post('/services', payload);
      UI.toast(response.message, 'success');
      UI.closeModal('service-modal');
      await load();
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  load();
})();
