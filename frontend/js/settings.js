(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const businessId = user.role === 'SUPER_ADMIN' ? Auth.selectedBusinessId() : user.business_id;
  const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const els = {
    form: document.getElementById('business-form'),
    name: document.getElementById('business-name'),
    phone: document.getElementById('business-phone'),
    timezone: document.getElementById('business-timezone'),
    address: document.getElementById('business-address'),
    logo: document.getElementById('business-logo'),
    description: document.getElementById('business-description'),
    active: document.getElementById('business-active'),
    activeWrap: document.getElementById('business-active-wrap'),
    alert: document.getElementById('business-alert'),
    submit: document.getElementById('business-submit'),
    metaId: document.getElementById('meta-id'),
    metaSlug: document.getElementById('meta-slug'),
    metaStatus: document.getElementById('meta-status'),
    metaCreated: document.getElementById('meta-created'),
    hoursForm: document.getElementById('hours-form'),
    hoursBody: document.getElementById('hours-body'),
    hoursAlert: document.getElementById('hours-alert'),
    hoursSubmit: document.getElementById('hours-submit')
  };

  let currentBusiness = null;

  if (user.role === 'SUPER_ADMIN') {
    els.activeWrap.classList.remove('hidden');
  }

  function timeValue(value) {
    return value ? String(value).slice(0, 5) : '';
  }

  function renderHours(hours) {
    const map = new Map((hours || []).map((item) => [Number(item.day_of_week), item]));
    els.hoursBody.innerHTML = DAY_NAMES.map((name, day) => {
      const item = map.get(day) || { open_time: '09:00:00', close_time: '21:00:00', is_closed: false };
      return `
        <tr data-day="${day}">
          <td class="primary">${name}</td>
          <td><input type="checkbox" class="hour-closed" ${item.is_closed ? 'checked' : ''}></td>
          <td><input type="time" class="hour-open" value="${timeValue(item.open_time)}" ${item.is_closed ? 'disabled' : ''}></td>
          <td><input type="time" class="hour-close" value="${timeValue(item.close_time)}" ${item.is_closed ? 'disabled' : ''}></td>
        </tr>
      `;
    }).join('');

    els.hoursBody.querySelectorAll('.hour-closed').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const row = checkbox.closest('tr');
        row.querySelectorAll('.hour-open, .hour-close').forEach((input) => {
          input.disabled = checkbox.checked;
        });
      });
    });
  }

  function fillBusiness(business) {
    currentBusiness = business;
    els.name.value = business.name || '';
    els.phone.value = business.phone || '';
    els.timezone.value = business.timezone || 'Asia/Jakarta';
    els.address.value = business.address || '';
    els.logo.value = business.logo_url || '';
    els.description.value = business.description || '';
    els.active.checked = Boolean(business.is_active);
    els.metaId.textContent = business.id;
    els.metaSlug.textContent = business.slug || '-';
    els.metaStatus.innerHTML = business.is_active
      ? '<span class="badge active">Aktif</span>'
      : '<span class="badge inactive">Nonaktif</span>';
    els.metaCreated.textContent = UI.formatDateTime(business.created_at);
    renderHours(business.operating_hours);
  }

  async function load() {
    try {
      const response = await Api.get(`/businesses/${businessId}`);
      fillBusiness(response.data);
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    }
  }

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');
    if (!els.name.value.trim()) {
      UI.setAlert(els.alert, 'error', 'Nama usaha wajib diisi.');
      return;
    }
    const payload = {
      name: els.name.value.trim(),
      phone: els.phone.value.trim(),
      timezone: els.timezone.value.trim(),
      address: els.address.value.trim(),
      logo_url: els.logo.value.trim(),
      description: els.description.value.trim()
    };
    if (user.role === 'SUPER_ADMIN') payload.is_active = els.active.checked;

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const response = await Api.put(`/businesses/${businessId}`, payload);
      UI.toast(response.message, 'success');
      fillBusiness({ ...currentBusiness, ...response.data, operating_hours: currentBusiness?.operating_hours || [] });
      if (user.role === 'SUPER_ADMIN') {
        Auth.setSelectedBusiness(businessId, response.data.name);
      } else {
        Auth.updateUser({ ...user, business_name: response.data.name });
      }
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });

  els.hoursForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.hoursAlert, 'error', '');
    const hours = [];
    els.hoursBody.querySelectorAll('tr').forEach((row) => {
      const day = Number(row.dataset.day);
      const closed = row.querySelector('.hour-closed').checked;
      hours.push({
        day_of_week: day,
        is_closed: closed,
        open_time: closed ? null : row.querySelector('.hour-open').value || '09:00',
        close_time: closed ? null : row.querySelector('.hour-close').value || '21:00'
      });
    });

    UI.setButtonLoading(els.hoursSubmit, true, 'Menyimpan...');
    try {
      const response = await Api.put(`/businesses/${businessId}/operating-hours`, { hours });
      UI.toast(response.message, 'success');
      if (currentBusiness) {
        currentBusiness.operating_hours = response.data;
        renderHours(response.data);
      }
    } catch (error) {
      UI.setAlert(els.hoursAlert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.hoursSubmit, false);
    }
  });

  load();
})();
