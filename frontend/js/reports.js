(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;
  if (user.role === 'SUPER_ADMIN' && !Auth.selectedBusinessId()) return;

  const businessId = user.role === 'SUPER_ADMIN' ? Auth.selectedBusinessId() : user.business_id;

  const els = {
    dailyFilter: document.getElementById('daily-filter'),
    monthlyFilter: document.getElementById('monthly-filter'),
    dailyFrom: document.getElementById('daily-from'),
    dailyTo: document.getElementById('daily-to'),
    dailyService: document.getElementById('daily-service'),
    dailyApply: document.getElementById('daily-apply'),
    monthlyMonth: document.getElementById('monthly-month'),
    monthlyService: document.getElementById('monthly-service'),
    monthlyApply: document.getElementById('monthly-apply'),
    period: document.getElementById('report-period'),
    generated: document.getElementById('report-generated'),
    printBusiness: document.getElementById('print-business'),
    printAddress: document.getElementById('print-address'),
    printPeriod: document.getElementById('print-period'),
    total: document.getElementById('rep-total'),
    completed: document.getElementById('rep-completed'),
    cancelled: document.getElementById('rep-cancelled'),
    skipped: document.getElementById('rep-skipped'),
    avgService: document.getElementById('rep-avg-service'),
    avgWait: document.getElementById('rep-avg-wait'),
    servicesBody: document.getElementById('report-services-body'),
    daysBody: document.getElementById('report-days-body'),
    dayTitle: document.getElementById('report-day-title'),
    refresh: document.getElementById('refresh-report'),
    print: document.getElementById('print-report')
  };

  const state = { mode: 'daily' };

  els.dailyFrom.value = UI.todayString();
  els.dailyTo.value = UI.todayString();
  els.monthlyMonth.value = UI.monthString();

  function monthLabel(value) {
    if (!value) return '-';
    const date = UI.parseDate(`${value}-01`);
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: UI.displayTimeZone() }).format(date);
  }

  function renderReport(report, mode) {
    const summary = report.summary || {};
    els.total.textContent = summary.total ?? 0;
    els.completed.textContent = summary.completed ?? 0;
    els.cancelled.textContent = summary.cancelled ?? 0;
    els.skipped.textContent = summary.skipped ?? 0;
    els.avgService.textContent = summary.avg_service_minutes ?? 0;
    els.avgWait.textContent = summary.avg_wait_minutes ?? 0;

    const periodLabel = mode === 'monthly'
      ? monthLabel(report.month)
      : `${UI.formatDate(report.range.from)} - ${UI.formatDate(report.range.to)}`;
    els.period.textContent = periodLabel;
    els.generated.textContent = `${UI.formatDateTime(new Date())}`;
    els.printPeriod.textContent = `${mode === 'monthly' ? 'Laporan Bulanan' : 'Laporan Harian'} · ${periodLabel}`;
    els.dayTitle.textContent = mode === 'monthly' ? 'Rekap Harian dalam Bulan' : 'Rekap Harian';

    const byService = report.by_service || [];
    els.servicesBody.innerHTML = byService.length === 0
      ? '<tr><td colspan="6"><div class="table-empty">Belum ada data layanan</div></td></tr>'
      : byService.map((item) => `
          <tr>
            <td class="primary">${UI.escapeHtml(item.service_name)}</td>
            <td>${item.total}</td>
            <td>${item.completed}</td>
            <td>${item.cancelled}</td>
            <td>${item.skipped}</td>
            <td>${item.avg_service_minutes ? `${item.avg_service_minutes} mnt` : '-'}</td>
          </tr>
        `).join('');

    const byDay = report.by_day || [];
    els.daysBody.innerHTML = byDay.length === 0
      ? '<tr><td colspan="5"><div class="table-empty">Belum ada data harian</div></td></tr>'
      : byDay.map((item) => `
          <tr>
            <td class="primary">${UI.formatDate(item.date)}</td>
            <td>${item.total}</td>
            <td>${item.completed}</td>
            <td>${item.cancelled}</td>
            <td>${item.skipped}</td>
          </tr>
        `).join('');
  }

  async function loadBusiness() {
    try {
      const response = await Api.get(`/businesses/${businessId}`);
      const business = response.data;
      els.printBusiness.textContent = business.name;
      els.printAddress.textContent = [business.address, business.phone].filter(Boolean).join(' · ') || '-';
    } catch (error) {
      els.printBusiness.textContent = user.business_name || 'QFlow';
    }
  }

  async function loadDaily() {
    const params = new URLSearchParams();
    params.set('from', els.dailyFrom.value || UI.todayString());
    params.set('to', els.dailyTo.value || els.dailyFrom.value || UI.todayString());
    if (els.dailyService.value) params.set('service_id', els.dailyService.value);
    try {
      const response = await Api.get(`/reports/daily?${params.toString()}`);
      renderReport(response.data, 'daily');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  async function loadMonthly() {
    const params = new URLSearchParams();
    params.set('month', els.monthlyMonth.value || UI.monthString());
    if (els.monthlyService.value) params.set('service_id', els.monthlyService.value);
    try {
      const response = await Api.get(`/reports/monthly?${params.toString()}`);
      renderReport(response.data, 'monthly');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  function loadCurrent() {
    return state.mode === 'monthly' ? loadMonthly() : loadDaily();
  }

  async function loadServices() {
    try {
      const response = await Api.get('/services');
      const services = response.data || [];
      UI.fillSelect(els.dailyService, services, 'id', 'name', 'Semua layanan');
      UI.fillSelect(els.monthlyService, services, 'id', 'name', 'Semua layanan');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      state.mode = tab.dataset.tab;
      els.dailyFilter.classList.toggle('hidden', state.mode !== 'daily');
      els.monthlyFilter.classList.toggle('hidden', state.mode !== 'monthly');
      loadCurrent();
    });
  });

  els.dailyApply.addEventListener('click', loadDaily);
  els.monthlyApply.addEventListener('click', loadMonthly);
  els.refresh.addEventListener('click', loadCurrent);
  els.print.addEventListener('click', () => window.print());

  loadBusiness();
  loadServices().then(loadDaily);
})();
