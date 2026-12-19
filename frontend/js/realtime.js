(function () {
  const state = {
    callbacks: new Set(),
    socket: null,
    pollTimer: null,
    pollIntervalMs: 5000,
    started: false,
    mode: 'connecting'
  };
  let notifyTimer = null;

  function selectedBusinessId() {
    const user = window.Auth && Auth.user ? Auth.user() : null;
    if (!user) return null;
    return user.role === 'SUPER_ADMIN' ? Auth.selectedBusinessId() : user.business_id || null;
  }

  function updatePill() {
    const pill = document.getElementById('live-pill') || document.querySelector('.live-pill');
    if (!pill) return;
    const labels = {
      connecting: 'Menghubungkan...',
      realtime: 'Live realtime',
      fallback: 'Polling fallback'
    };
    pill.classList.toggle('realtime', state.mode === 'realtime');
    pill.classList.toggle('fallback', state.mode === 'fallback');
    pill.dataset.mode = state.mode;
    pill.innerHTML = `<span class="dot"></span>${labels[state.mode] || labels.connecting}`;
  }

  function notify(reason) {
    if (notifyTimer) return;
    notifyTimer = setTimeout(() => {
      notifyTimer = null;
      state.callbacks.forEach((entry) => {
        try {
          const result = entry.callback(reason);
          if (result && typeof result.catch === 'function') {
            result.catch((error) => console.error('[realtime]', error));
          }
        } catch (error) {
          console.error('[realtime]', error);
        }
      });
    }, 80);
  }

  function ensureFallback() {
    if (state.pollTimer) return;
    state.pollTimer = setInterval(() => {
      if (!document.hidden) notify('poll');
    }, Math.max(2000, state.pollIntervalMs));
  }

  function stopFallback() {
    if (!state.pollTimer) return;
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }

  function connect() {
    if (state.started) return;
    state.started = true;
    const token = window.Auth && Auth.token ? Auth.token() : '';
    if (!token || typeof window.io !== 'function') {
      state.mode = 'fallback';
      ensureFallback();
      updatePill();
      return;
    }

    state.mode = 'connecting';
    updatePill();
    const socket = window.io({
      auth: (callback) => {
        callback({
          token: window.Auth && Auth.token ? Auth.token() : '',
          business_id: selectedBusinessId()
        });
      },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 8000,
      transports: ['websocket', 'polling']
    });
    state.socket = socket;

    socket.on('connect', () => {
      state.mode = 'realtime';
      stopFallback();
      updatePill();
      notify('realtime');
    });
    socket.on('disconnect', () => {
      state.mode = 'fallback';
      ensureFallback();
      updatePill();
    });
    socket.on('connect_error', () => {
      state.mode = 'fallback';
      ensureFallback();
      updatePill();
    });
    socket.on('queue:updated', () => notify('queue'));
    socket.on('business:updated', () => notify('business'));
    socket.on('realtime:ready', () => notify('ready'));
  }

  function subscribe(callback, interval) {
    if (typeof callback !== 'function') return () => {};
    state.pollIntervalMs = interval || window.QFLOW_CONFIG?.POLL_INTERVAL_MS || 5000;
    const entry = { callback };
    state.callbacks.add(entry);
    connect();
    if (!state.socket || !state.socket.connected) ensureFallback();
    return () => {
      state.callbacks.delete(entry);
      if (state.callbacks.size === 0) {
        stopFallback();
        if (state.socket) {
          state.socket.disconnect();
          state.socket = null;
        }
        state.started = false;
      }
    };
  }

  window.addEventListener('online', () => {
    if (state.socket && !state.socket.connected) state.socket.connect();
  });
  window.addEventListener('offline', () => {
    state.mode = 'fallback';
    ensureFallback();
    updatePill();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!state.socket || !state.socket.connected)) notify('visible');
  });
  window.addEventListener('beforeunload', () => {
    stopFallback();
    if (state.socket) state.socket.disconnect();
  });

  window.QFlowRealtime = {
    subscribe,
    updatePill,
    mode: () => state.mode,
    refresh: () => notify('manual')
  };
})();
