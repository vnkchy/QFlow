(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN']);
  if (!user) return;

  const els = {
    grid: document.getElementById('business-grid'),
    modal: document.getElementById('business-modal'),
    title: document.getElementById('business-modal-title'),
    form: document.getElementById('business-form'),
    id: document.getElementById('business-id'),
    name: document.getElementById('business-name'),
    phone: document.getElementById('business-phone'),
    timezone: document.getElementById('business-timezone'),
    address: document.getElementById('business-address'),
    description: document.getElementById('business-description'),
    active: document.getElementById('business-active'),
    alert: document.getElementById('business-alert'),
    submit: document.getElementById('business-submit')
  };

  let businesses = [];

  function render() {
    if (businesses.length === 0) {
      els.grid.innerHTML = '<div class="card" style="grid-column:1/-1"><div class="table-empty">Belum ada usaha. Tambahkan usaha pertama Anda.</div></div>';
      return;
    }
    els.grid.innerHTML = businesses
      .map((business) => `
        <article class="business-card">
          <div class="business-card-head">
            <div class="logo">${UI.initials(business.name)}</div>
            <div style="flex:1;min-width:0">
              <strong>${UI.escapeHtml(business.name)}</strong>
              <span>${UI.escapeHtml(business.address || 'Alamat belum diisi')}</span>
            </div>
            ${business.is_active ? '<span class="badge active">Aktif</span>' : '<span class="badge inactive">Nonaktif</span>'}
          </div>
          <div class="business-card-meta">
            <span>Layanan <strong>${business.service_count ?? 0}</strong></span>
            <span>Petugas <strong>${business.staff_count ?? 0}</strong></span>
            <span>Loket <strong>${business.counter_count ?? 0}</strong></span>
          </div>
          <div class="business-card-meta">
            <span>${UI.escapeHtml(business.phone || 'Tanpa telepon')}</span>
            <span>${UI.escapeHtml(business.slug)}</span>
          </div>
          <div class="business-card-actions">
            <button class="btn primary sm" data-manage="${business.id}" ${business.is_active ? '' : 'disabled'}>Kelola</button>
            <button class="btn secondary sm" data-edit="${business.id}">Edit</button>
            ${Number(business.id) === Number(Auth.selectedBusinessId()) ? '<span class="badge called" style="align-self:center">Usaha aktif</span>' : ''}
          </div>
        </article>
      `)
      .join('');
  }

  async function load() {
    try {
      const response = await Api.get('/businesses');
      businesses = response.data || [];
      render();
    } catch (error) {
      els.grid.innerHTML = `<div class="card" style="grid-column:1/-1"><div class="table-empty">${UI.escapeHtml(error.message)}</div></div>`;
    }
  }

  function openCreate() {
    els.title.textContent = 'Tambah Usaha';
    els.form.reset();
    els.id.value = '';
    els.timezone.value = 'Asia/Jakarta';
    els.active.checked = true;
    els.active.disabled = true;
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('business-modal');
  }

  function openEdit(business) {
    els.title.textContent = 'Edit Usaha';
    els.id.value = business.id;
    els.name.value = business.name;
    els.phone.value = business.phone || '';
    els.timezone.value = business.timezone || 'Asia/Jakarta';
    els.address.value = business.address || '';
    els.description.value = business.description || '';
    els.active.checked = Boolean(business.is_active);
    els.active.disabled = false;
    UI.setAlert(els.alert, 'error', '');
    UI.openModal('business-modal');
  }

  document.getElementById('add-business-btn').addEventListener('click', openCreate);

  els.grid.addEventListener('click', (event) => {
    const manageButton = event.target.closest('[data-manage]');
    if (manageButton) {
      const business = businesses.find((item) => String(item.id) === manageButton.dataset.manage);
      if (!business) return;
      Auth.setSelectedBusiness(business.id, business.name);
      window.location.href = '/admin/dashboard.html';
      return;
    }
    const editButton = event.target.closest('[data-edit]');
    if (editButton) {
      const business = businesses.find((item) => String(item.id) === editButton.dataset.edit);
      if (business) openEdit(business);
    }
  });

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');
    const id = els.id.value;
    const payload = {
      name: els.name.value.trim(),
      phone: els.phone.value.trim(),
      timezone: els.timezone.value.trim(),
      address: els.address.value.trim(),
      description: els.description.value.trim()
    };
    if (id) payload.is_active = els.active.checked;
    if (!payload.name) {
      UI.setAlert(els.alert, 'error', 'Nama usaha wajib diisi.');
      return;
    }

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const response = id
        ? await Api.put(`/businesses/${id}`, payload)
        : await Api.post('/businesses', payload);
      UI.toast(response.message, 'success');
      UI.closeModal('business-modal');
      if (id && Number(id) === Number(Auth.selectedBusinessId())) {
        Auth.setSelectedBusiness(id, response.data.name);
      }
      await load();
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  load();
})();
