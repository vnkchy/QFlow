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
    openTime: document.getElementById('business-open-time'),
    closeTime: document.getElementById('business-close-time'),
    tempClosed: document.getElementById('business-temp-closed'),
    latitude: document.getElementById('business-latitude'),
    longitude: document.getElementById('business-longitude'),
    locationBtn: document.getElementById('business-location-btn'),
    mapsUrl: document.getElementById('business-maps-url'),
    dailyLimit: document.getElementById('business-daily-limit'),
    radius: document.getElementById('business-radius'),
    requireLocation: document.getElementById('business-require-location'),
    requireQr: document.getElementById('business-require-qr'),
    qrImage: document.getElementById('business-qr-image'),
    qrStatus: document.getElementById('business-qr-status'),
    qrGenerate: document.getElementById('business-qr-generate'),
    alert: document.getElementById('business-alert'),
    submit: document.getElementById('business-submit'),
    metaId: document.getElementById('meta-id'),
    metaSlug: document.getElementById('meta-slug'),
    metaStatus: document.getElementById('meta-status'),
    metaOperational: document.getElementById('meta-operational'),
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

  function renderQr(data) {
    if (data && data.has_qr && data.qr_image) {
      els.qrImage.src = data.qr_image;
      els.qrImage.classList.remove('hidden');
      els.qrStatus.textContent = 'QR siap digunakan.';
    } else {
      els.qrImage.classList.add('hidden');
      els.qrImage.removeAttribute('src');
      els.qrStatus.textContent = 'QR belum dibuat. Klik tombol untuk membuat QR.';
    }
  }

  async function loadQrPreview() {
    try {
      const response = await Api.get(`/businesses/${businessId}/qr`);
      renderQr(response.data);
    } catch (error) {
      els.qrImage.classList.add('hidden');
      els.qrStatus.textContent = 'Gagal memuat QR.';
    }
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
    els.openTime.value = timeValue(business.open_time || business.effective_open_time) || '09:00';
    els.closeTime.value = timeValue(business.close_time || business.effective_close_time) || '21:00';
    els.tempClosed.checked = Boolean(business.is_temporarily_closed);
    els.latitude.value =
      business.latitude === null || business.latitude === undefined ? '' : business.latitude;
    els.longitude.value =
      business.longitude === null || business.longitude === undefined ? '' : business.longitude;
    els.mapsUrl.value = business.google_maps_url || '';
    els.dailyLimit.value =
      business.daily_queue_limit === null || business.daily_queue_limit === undefined
        ? ''
        : business.daily_queue_limit;
    els.radius.value = Number(business.location_radius_m) || 100;
    els.requireLocation.checked = Boolean(business.require_location_validation);
    els.requireQr.checked = Boolean(business.require_qr_scan);
    els.metaId.textContent = business.id;
    els.metaSlug.textContent = business.slug || '-';
    els.metaStatus.innerHTML = business.is_active
      ? '<span class="badge active">Aktif</span>'
      : '<span class="badge inactive">Nonaktif</span>';
    els.metaOperational.innerHTML = business.is_open
      ? '<span class="badge active">Buka</span>'
      : '<span class="badge inactive">Tutup</span>';
    els.metaOperational.title = business.status_message || '';
    els.metaCreated.textContent = UI.formatDateTime(business.created_at);
    renderHours(business.operating_hours);
    loadQrPreview();
  }

  async function load() {
    try {
      const response = await Api.get(`/businesses/${businessId}`);
      fillBusiness(response.data);
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    }
  }

  els.locationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      UI.toast('Browser tidak mendukung geolokasi.', 'error');
      return;
    }
    UI.setButtonLoading(els.locationBtn, true, 'Mengambil...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        els.latitude.value = position.coords.latitude.toFixed(7);
        els.longitude.value = position.coords.longitude.toFixed(7);
        UI.setButtonLoading(els.locationBtn, false);
        UI.toast('Lokasi perangkat berhasil diisi.', 'success');
      },
      (error) => {
        UI.setButtonLoading(els.locationBtn, false);
        const message =
          error.code === 1
            ? 'Izin lokasi ditolak. Izinkan akses lokasi pada browser.'
            : 'Gagal mendapatkan lokasi perangkat.';
        UI.toast(message, 'error');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });

  els.qrGenerate.addEventListener('click', async () => {
    if (currentBusiness?.has_qr && !window.confirm('Ganti QR usaha? QR lama tidak akan berlaku lagi.')) {
      return;
    }
    UI.setButtonLoading(els.qrGenerate, true, 'Membuat...');
    try {
      const response = await Api.post(`/businesses/${businessId}/qr`);
      renderQr(response.data);
      if (currentBusiness) currentBusiness.has_qr = Boolean(response.data.has_qr);
      UI.toast(response.message, 'success');
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.setButtonLoading(els.qrGenerate, false);
    }
  });

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');
    if (!els.name.value.trim()) {
      UI.setAlert(els.alert, 'error', 'Nama usaha wajib diisi.');
      return;
    }
    if (!els.openTime.value || !els.closeTime.value) {
      UI.setAlert(els.alert, 'error', 'Jam buka utama dan jam tutup utama wajib diisi.');
      return;
    }

    const latitudeText = els.latitude.value.trim();
    const longitudeText = els.longitude.value.trim();
    if ((latitudeText === '') !== (longitudeText === '')) {
      UI.setAlert(els.alert, 'error', 'Latitude dan longitude harus diisi berpasangan.');
      return;
    }
    if (els.requireLocation.checked && (latitudeText === '' || longitudeText === '')) {
      UI.setAlert(els.alert, 'error', 'Isi lokasi usaha sebelum mengaktifkan validasi lokasi.');
      return;
    }

    const dailyText = els.dailyLimit.value.trim();
    const radiusText = els.radius.value.trim();
    const payload = {
      name: els.name.value.trim(),
      phone: els.phone.value.trim(),
      timezone: els.timezone.value.trim(),
      address: els.address.value.trim(),
      logo_url: els.logo.value.trim(),
      description: els.description.value.trim(),
      open_time: els.openTime.value,
      close_time: els.closeTime.value,
      is_temporarily_closed: els.tempClosed.checked,
      latitude: latitudeText === '' ? null : Number(latitudeText),
      longitude: longitudeText === '' ? null : Number(longitudeText),
      google_maps_url: els.mapsUrl.value.trim(),
      daily_queue_limit: dailyText === '' ? null : Number(dailyText),
      require_qr_scan: els.requireQr.checked,
      require_location_validation: els.requireLocation.checked,
      location_radius_m: radiusText === '' ? 100 : Number(radiusText)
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
      await load();
    } catch (error) {
      UI.setAlert(els.hoursAlert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.hoursSubmit, false);
    }
  });

  load();
  initMap();
  },

  function initMap() {
    const latitude = parseFloat(els.latitude.value) || -6.2000000;
    const longitude = parseFloat(els.longitude.value) || 106.8166667;

    const map = new google.maps.Map(document.getElementById('map'), {
      zoom: 15,
      center: { lat: latitude, lng: longitude },
      mapTypeId: google.maps.MapTypeId.ROADMAP,
    });

    const marker = new google.maps.Marker({
      position: { lat: latitude, lng: longitude },
      map: map,
      draggable: true,
      title: 'Usaha QFlow',
    });

    google.maps.event.addListener(marker, 'dragend', (e) => {
      els.latitude.value = e.latLng.lat().toFixed(7);
      els.longitude.value = e.latLng.lng().toFixed(7);
      els.mapsUrl.value = `https://www.google.com/maps/search/?api=1&query=${e.latLng.lat()},${e.latLng.lng()}`;
    });
  };
});
