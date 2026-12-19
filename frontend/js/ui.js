(function () {
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    scissors: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6 20 19M20 5 8.2 16.4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.12.37.4.67.77.82H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    building: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 21V9h6v12M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 15h.01M15 15h.01"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 12h20"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    play: '<path d="m6 4 14 8-14 8z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    skip: '<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
    megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    ticket: '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4z"/><path d="M13 7v2M13 12v2M13 17v2"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24M1 1l22 22"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
    star: '<path d="m12 2.5 2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96z"/>'
  };

  function icon(name, className = '') {
    const path = ICONS[name] || ICONS.info;
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function displayTimeZone() {
    try {
      const user = window.Auth && typeof Auth.user === 'function' ? Auth.user() : null;
      if (user && user.business_timezone) return user.business_timezone;
    } catch (error) {
      // ignore storage issues
    }
    return (window.QFLOW_CONFIG && window.QFLOW_CONFIG.TIMEZONE) || 'Asia/Jakarta';
  }

  function timeZoneOffsetMs(date, timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).formatToParts(date);
      const map = {};
      for (const part of parts) {
        if (part.type !== 'literal') map[part.type] = part.value;
      }
      const asUTC = Date.UTC(
        Number(map.year),
        Number(map.month) - 1,
        Number(map.day),
        Number(map.hour),
        Number(map.minute),
        Number(map.second)
      );
      return asUTC - date.getTime();
    } catch (error) {
      return 0;
    }
  }

  function zonedTimeToDate(parts, timeZone) {
    const { year, month, day, hour = 0, minute = 0, second = 0 } = parts;
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
    let result = new Date(utcGuess - timeZoneOffsetMs(new Date(utcGuess), timeZone));
    result = new Date(utcGuess - timeZoneOffsetMs(result, timeZone));
    return result;
  }

  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    const text = String(value).trim();
    const timeZone = displayTimeZone();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const [year, month, day] = text.split('-').map(Number);
      return zonedTimeToDate({ year, month, day, hour: 12 }, timeZone);
    }
    if (/([zZ]|[+-]\d{2}:?\d{2})$/.test(text)) return new Date(text.replace(' ', 'T'));
    const match = text.replace(' ', 'T').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!match) return new Date(text);
    return zonedTimeToDate({
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      hour: Number(match[4]),
      minute: Number(match[5]),
      second: Number(match[6] || 0)
    }, timeZone);
  }

  const formatterCache = new Map();
  function getFormatters(timeZone) {
    let formatters = formatterCache.get(timeZone);
    if (!formatters) {
      formatters = {
        date: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone }),
        time: new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }),
        dateTime: new Intl.DateTimeFormat('id-ID', {
          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone
        })
      };
      formatterCache.set(timeZone, formatters);
    }
    return formatters;
  }

  function formatDate(value) {
    const date = parseDate(value);
    return date && !Number.isNaN(date.getTime()) ? getFormatters(displayTimeZone()).date.format(date) : '-';
  }

  function formatTime(value) {
    const date = parseDate(value);
    return date && !Number.isNaN(date.getTime()) ? getFormatters(displayTimeZone()).time.format(date) : '-';
  }

  function formatDateTime(value) {
    const date = parseDate(value);
    return date && !Number.isNaN(date.getTime()) ? getFormatters(displayTimeZone()).dateTime.format(date) : '-';
  }

  function todayString() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: displayTimeZone(),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const map = {};
    for (const part of parts) {
      if (part.type !== 'literal') map[part.type] = part.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
  }

  function monthString() {
    return todayString().slice(0, 7);
  }

  function nowTimeLabel() {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: displayTimeZone()
    }).format(new Date());
  }

  const STATUS_LABELS = {
    WAITING: 'Menunggu',
    CALLED: 'Dipanggil',
    SERVING: 'Dilayani',
    SKIPPED: 'Dilewati',
    COMPLETED: 'Selesai',
    CANCELLED: 'Dibatalkan'
  };

  function statusBadge(status) {
    const key = String(status || '').toUpperCase();
    return `<span class="badge ${key.toLowerCase()}">${STATUS_LABELS[key] || escapeHtml(status || '-')}</span>`;
  }

  function activeBadge(active) {
    return active
      ? '<span class="badge active">Aktif</span>'
      : '<span class="badge inactive">Nonaktif</span>';
  }

  function initials(name) {
    return String(name || 'Q')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  function toast(message, type = 'info') {
    let stack = document.getElementById('toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toast-stack';
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const icons = { success: 'check', error: 'alert', info: 'info' };
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.innerHTML = `${icon(icons[type] || 'info')}<span>${escapeHtml(message)}</span>`;
    stack.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transform = 'translateY(6px)';
      item.style.transition = 'all .2s ease';
      setTimeout(() => item.remove(), 220);
    }, 4200);
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const firstInput = modal.querySelector('input, select, textarea, button');
    if (firstInput) setTimeout(() => firstInput.focus(), 40);
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = true;
    if (!document.querySelector('.modal-backdrop:not([hidden])')) {
      document.body.style.overflow = '';
    }
  }

  function setAlert(element, type, message) {
    if (!element) return;
    if (!message) {
      element.innerHTML = '';
      element.classList.add('hidden');
      return;
    }
    element.classList.remove('hidden');
    element.className = `alert ${type}`;
    const icons = { error: 'alert', warning: 'alert', info: 'info', success: 'check' };
    element.innerHTML = `${icon(icons[type] || 'info')}<div>${escapeHtml(message)}</div>`;
  }

  function setButtonLoading(button, loading, loadingText = 'Memproses...') {
    if (!button) return;
    if (loading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner"></span><span>${escapeHtml(loadingText)}</span>`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
      }
    }
  }

  function formToObject(form) {
    const result = {};
    const data = new FormData(form);
    for (const [key, value] of data.entries()) {
      result[key] = typeof value === 'string' ? value.trim() : value;
    }
    return result;
  }

  function fillSelect(select, items, valueKey, labelKey, placeholder = null) {
    if (!select) return;
    const current = select.value;
    select.innerHTML = placeholder
      ? `<option value="">${escapeHtml(placeholder)}</option>`
      : '';
    for (const item of items) {
      const option = document.createElement('option');
      option.value = item[valueKey];
      option.textContent = typeof labelKey === 'function' ? labelKey(item) : item[labelKey];
      select.appendChild(option);
    }
    if (current && items.some((item) => String(item[valueKey]) === String(current))) {
      select.value = current;
    }
  }

  function emptyRow(colspan, message = 'Belum ada data') {
    return `<tr><td colspan="${colspan}"><div class="table-empty">${icon('tray') || ''}<div>${escapeHtml(message)}</div></div></td></tr>`;
  }

  function startPolling(callback, interval = window.QFLOW_CONFIG?.POLL_INTERVAL_MS || 5000) {
    let busy = false;
    const run = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        await callback();
      } catch (error) {
        console.error('[poll]', error);
      } finally {
        busy = false;
      }
    };
    if (window.QFlowRealtime && typeof window.QFlowRealtime.subscribe === 'function') {
      run();
      return window.QFlowRealtime.subscribe(run, interval);
    }
    run();
    const timer = setInterval(run, interval);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) run();
    });
    return timer;
  }

  function roleLabel(role) {
    return {
      SUPER_ADMIN: 'Super Admin',
      BUSINESS_ADMIN: 'Admin Usaha',
      STAFF: 'Petugas',
      CUSTOMER: 'Pelanggan'
    }[role] || role;
  }

  function navItems(role) {
    const items = [];
    if (role === 'SUPER_ADMIN') {
      items.push({ page: 'businesses', href: '/admin/businesses.html', label: 'Daftar Usaha', icon: 'briefcase', section: 'Platform' });
      items.push({ page: 'dashboard', href: '/admin/dashboard.html', label: 'Dashboard', icon: 'grid', section: 'Operasional' });
    } else {
      items.push({ page: 'dashboard', href: '/admin/dashboard.html', label: 'Dashboard', icon: 'grid', section: 'Menu Utama' });
    }
    items.push({ page: 'queues', href: '/admin/queues.html', label: 'Antrean', icon: 'list' });
    items.push({ page: 'services', href: '/admin/services.html', label: 'Layanan', icon: 'scissors' });
    items.push({ page: 'customers', href: '/admin/customers.html', label: 'Pelanggan', icon: 'user', section: role === 'SUPER_ADMIN' ? 'Platform' : undefined });
    items.push({ page: 'staff', href: '/admin/staff.html', label: 'Petugas', icon: 'users' });
    items.push({ page: 'counters', href: '/admin/counters.html', label: 'Loket', icon: 'monitor' });
    items.push({ page: 'reviews', href: '/admin/reviews.html', label: 'Ulasan & Rating', icon: 'star' });
    items.push({ page: 'reports', href: '/admin/reports.html', label: 'Laporan', icon: 'chart' });
    items.push({ page: 'settings', href: '/admin/settings.html', label: 'Pengaturan', icon: 'settings' });
    items.push({ page: 'account', href: '/admin/account.html', label: 'Akun Saya', icon: 'user', section: 'Akun' });
    return items;
  }

  async function initAdminShell() {
    const body = document.body;
    const page = body.dataset.page || '';
    const roles = (body.dataset.roles || 'SUPER_ADMIN,BUSINESS_ADMIN')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const user = Auth.requireAuth(roles);
    if (!user) return;

    const isSuper = user.role === 'SUPER_ADMIN';
    const requiresBusiness = body.dataset.requiresBusiness === 'true';
    if (isSuper && requiresBusiness && !Auth.selectedBusinessId()) {
      window.location.href = '/admin/businesses.html';
      return;
    }

    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    if (!sidebar || !topbar) return;

    const items = navItems(user.role);
    const sections = [];
    for (const item of items) {
      const sectionName = item.section || sections[sections.length - 1]?.name || 'Menu';
      let section = sections.find((entry) => entry.name === sectionName);
      if (!section) {
        section = { name: sectionName, items: [] };
        sections.push(section);
      }
      section.items.push(item);
    }

    const navHtml = sections
      .map((section) => `
        <div class="nav-section-label">${escapeHtml(section.name)}</div>
        ${section.items.map((item) => `
          <a class="nav-link ${item.page === page ? 'active' : ''}" href="${item.href}">
            ${icon(item.icon)}<span>${escapeHtml(item.label)}</span>
          </a>
        `).join('')}
      `)
      .join('');

    const businessLabel = isSuper
      ? Auth.selectedBusinessName() || 'Pilih usaha'
      : user.business_name || 'Usaha';

    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <img src="/assets/logo.svg" alt="QFlow">
        <div><strong>QFlow</strong><span>Smart Queue</span></div>
      </div>
      <nav class="sidebar-nav">${navHtml}</nav>
      <div class="sidebar-footer">
        <div class="business-mini">
          ${icon('building')}
          <div><span>${isSuper ? 'Usaha aktif' : 'Usaha'}</span><strong>${escapeHtml(businessLabel)}</strong></div>
        </div>
        <button class="sidebar-logout" id="sidebar-logout">${icon('logout')} Keluar</button>
      </div>
    `;

    const title = body.dataset.title || 'Dashboard';
    const subtitle = body.dataset.subtitle || '';
    topbar.innerHTML = `
      <button class="icon-btn mobile-menu" id="mobile-menu" aria-label="Buka menu">${icon('menu')}</button>
      <div class="topbar-title">
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
      </div>
      <div class="topbar-actions">
        ${isSuper ? '<select class="topbar-select" id="business-switcher" aria-label="Pilih usaha"></select>' : `<div class="business-pill">${icon('building')}<span>${escapeHtml(user.business_name || '')}</span></div>`}
        <div class="live-pill" id="live-pill"><span class="dot"></span> Menghubungkan...</div>
        <div class="user-chip">
          <div class="user-meta"><strong>${escapeHtml(user.name)}</strong><span>${roleLabel(user.role)}</span></div>
          <div class="avatar">${initials(user.name)}</div>
        </div>
        <button class="icon-btn" id="topbar-logout" title="Keluar" aria-label="Keluar">${icon('logout')}</button>
      </div>
    `;

    document.title = `${title} - QFlow`;
    window.QFlowRealtime?.updatePill?.();

    const overlay = document.getElementById('sidebar-overlay');
    document.getElementById('mobile-menu')?.addEventListener('click', () => {
      sidebar.classList.add('open');
      overlay?.classList.add('show');
    });
    overlay?.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('show');
    });

    const logout = async () => {
      try {
        await Api.post('/auth/logout');
      } catch (error) {
        // session may already be invalid
      }
      Auth.clear();
      window.location.href = '/login.html';
    };
    document.getElementById('sidebar-logout')?.addEventListener('click', logout);
    document.getElementById('topbar-logout')?.addEventListener('click', logout);

    if (isSuper) {
      const select = document.getElementById('business-switcher');
      try {
        const response = await Api.get('/businesses');
        const businesses = response.data || [];
        if (businesses.length === 0) {
          select.innerHTML = '<option value="">Belum ada usaha</option>';
        } else {
          select.innerHTML = '<option value="">Pilih usaha...</option>' + businesses
            .map((business) => `<option value="${business.id}">${escapeHtml(business.name)}</option>`)
            .join('');
          const selected = Auth.selectedBusinessId();
          if (selected && businesses.some((business) => Number(business.id) === Number(selected))) {
            select.value = String(selected);
          }
          select.addEventListener('change', () => {
            const business = businesses.find((item) => String(item.id) === select.value);
            Auth.setSelectedBusiness(select.value || null, business?.name || '');
            window.location.reload();
          });
        }
      } catch (error) {
        select.innerHTML = '<option value="">Gagal memuat usaha</option>';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) closeModal(backdrop.id);
      });
    });
    document.querySelectorAll('[data-close-modal]').forEach((button) => {
      button.addEventListener('click', () => closeModal(button.dataset.closeModal));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not([hidden])').forEach((modal) => closeModal(modal.id));
      }
    });
    if (document.body.dataset.shell === 'admin') {
      initAdminShell();
    }
  });

  window.UI = {
    icon,
    escapeHtml,
    parseDate,
    displayTimeZone,
    formatDate,
    formatTime,
    formatDateTime,
    todayString,
    monthString,
    nowTimeLabel,
    statusBadge,
    activeBadge,
    statusLabel: (status) => STATUS_LABELS[String(status || '').toUpperCase()] || status,
    initials,
    toast,
    openModal,
    closeModal,
    setAlert,
    setButtonLoading,
    formToObject,
    fillSelect,
    emptyRow,
    startPolling,
    roleLabel,
    initAdminShell
  };
})();
