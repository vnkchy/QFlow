(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const isSuper = user.role === 'SUPER_ADMIN';

  const els = {
    body: document.getElementById('staff-body'),
    search: document.getElementById('search-staff'),
    roleFilter: document.getElementById('filter-role'),
    reload: document.getElementById('reload-staff'),
    modal: document.getElementById('staff-modal'),
    title: document.getElementById('staff-modal-title'),
    form: document.getElementById('staff-form'),
    id: document.getElementById('staff-id'),
    name: document.getElementById('staff-name'),
    email: document.getElementById('staff-email'),
    phone: document.getElementById('staff-phone'),
    role: document.getElementById('staff-role'),
    counter: document.getElementById('staff-counter'),
    password: document.getElementById('staff-password'),
    passwordHint: document.getElementById('password-hint'),
    passwordRequired: document.getElementById('password-required'),
    active: document.getElementById('staff-active'),
    alert: document.getElementById('staff-alert'),
    submit: document.getElementById('staff-submit')
  };

  let users = [];
  let counters = [];

  if (isSuper) {
    els.role.innerHTML = '<option value="STAFF">Petugas</option><option value="BUSINESS_ADMIN">Admin Usaha</option>';
  }

  function render() {
    const term = els.search.value.trim().toLowerCase();
    const role = els.roleFilter.value;
    const filtered = users.filter((item) => {
      const matchesTerm = !term || item.name.toLowerCase().includes(term) || item.email.toLowerCase().includes(term);
      const matchesRole = !role || item.role === role;
      return matchesTerm && matchesRole;
    });

    if (filtered.length === 0) {
      els.body.innerHTML = '<tr><td colspan="7"><div class="table-empty">Belum ada petugas yang sesuai filter</div></td></tr>';
      return;
    }

    els.body.innerHTML = filtered
      .map((item) => `
        <tr>
          <td><div class="primary">${UI.escapeHtml(item.name)}</div></td>
          <td>${UI.escapeHtml(item.email)}</td>
          <td>${item.phone ? UI.escapeHtml(item.phone) : '<span class="text-muted">-</span>'}</td>
          <td><span class="badge ${item.role === 'BUSINESS_ADMIN' ? 'called' : 'neutral'}">${UI.roleLabel(item.role)}</span></td>
          <td>${item.counter_name ? UI.escapeHtml(item.counter_name) : '<span class="text-muted">Belum ditugaskan</span>'}</td>
          <td>${UI.activeBadge(Boolean(item.is_active))}</td>
          <td class="text-right">
            <div class="actions" style="justify-content:flex-end">
              <button class="btn secondary sm" data-edit="${item.id}">Edit</button>
              ${Number(item.id) === Number(user.id) ? '' : `<button class="btn danger-soft sm" data-delete="${item.id}">Nonaktifkan</button>`}
            </div>
          </td>
        </tr>
      `)
      .join('');
  }

  async function loadCounters() {
    try {
      const response = await Api.get('/counters');
      counters = (response.data || []).filter((counter) => counter.is_active);
      UI.fillSelect(
        els.counter,
        counters,
        'id',
        (counter) => counter.staff_name ? `${counter.name} (${counter.staff_name})` : counter.name,
        'Belum ditugaskan'
      );
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  async function load() {
    try {
      const response = await Api.get('/users');
      users = response.data || [];
      render();
    } catch (error) {
      els.body.innerHTML = `<tr><td colspan="7"><div class="table-empty">${UI.escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  function toggleRoleFields() {
    const isStaff = els.role.value === 'STAFF';
    els.counter.disabled = !isStaff;
    if (!isStaff) els.counter.value = '';
  }

  function openCreate() {
    els.title.textContent = 'Tambah Petugas';
    els.form.reset();
    els.id.value = '';
    els.role.value = 'STAFF';
    els.active.checked = true;
    els.password.required = true;
    els.passwordRequired.classList.remove('hidden');
    els.passwordHint.textContent = 'Wajib diisi untuk petugas baru.';
    els.password.placeholder = 'Minimal 8 karakter';
    UI.setAlert(els.alert, 'error', '');
    toggleRoleFields();
    UI.openModal('staff-modal');
  }

  function openEdit(item) {
    els.title.textContent = 'Edit Petugas';
    els.id.value = item.id;
    els.name.value = item.name;
    els.email.value = item.email;
    els.phone.value = item.phone || '';
    els.role.value = item.role;
    els.counter.value = item.counter_id || '';
    els.password.value = '';
    els.password.required = false;
    els.passwordRequired.classList.add('hidden');
    els.passwordHint.textContent = 'Kosongkan jika tidak ingin mengubah password.';
    els.password.placeholder = 'Password baru (opsional)';
    els.active.checked = Boolean(item.is_active);
    UI.setAlert(els.alert, 'error', '');
    toggleRoleFields();
    UI.openModal('staff-modal');
  }

  document.getElementById('add-staff-btn').addEventListener('click', async () => {
    await loadCounters();
    openCreate();
  });
  els.reload.addEventListener('click', load);
  els.search.addEventListener('input', render);
  els.roleFilter.addEventListener('change', render);
  els.role.addEventListener('change', toggleRoleFields);

  els.body.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit]');
    if (editButton) {
      const item = users.find((entry) => String(entry.id) === editButton.dataset.edit);
      if (item) {
        loadCounters().then(() => openEdit(item));
      }
      return;
    }
    const deleteButton = event.target.closest('[data-delete]');
    if (deleteButton) {
      const item = users.find((entry) => String(entry.id) === deleteButton.dataset.delete);
      if (!item) return;
      if (!window.confirm(`Nonaktifkan akun ${item.name}? Petugas tidak akan bisa login kembali.`)) return;
      Api.del(`/users/${item.id}`)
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

    const id = els.id.value;
    const payload = {
      name: els.name.value.trim(),
      email: els.email.value.trim(),
      phone: els.phone.value.trim(),
      role: els.role.value,
      counter_id: els.role.value === 'STAFF' ? els.counter.value || null : null,
      is_active: els.active.checked
    };
    if (!payload.name || !payload.email) {
      UI.setAlert(els.alert, 'error', 'Nama dan email wajib diisi.');
      return;
    }
    if (!id) {
      if (!els.password.value || els.password.value.length < 8) {
        UI.setAlert(els.alert, 'error', 'Password minimal 8 karakter untuk petugas baru.');
        return;
      }
      payload.password = els.password.value;
    } else if (els.password.value) {
      if (els.password.value.length < 8) {
        UI.setAlert(els.alert, 'error', 'Password baru minimal 8 karakter.');
        return;
      }
      payload.password = els.password.value;
    }

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const response = id ? await Api.put(`/users/${id}`, payload) : await Api.post('/users', payload);
      UI.toast(response.message, 'success');
      UI.closeModal('staff-modal');
      await load();
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  loadCounters();
  load();
})();
