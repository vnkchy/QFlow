(function () {
  const TOKEN_KEY = 'qflow_token';
  const USER_KEY = 'qflow_user';
  const BUSINESS_KEY = 'qflow_business_id';
  const BUSINESS_NAME_KEY = 'qflow_business_name';

  function apiBase() {
    const configured = String(window.QFLOW_CONFIG?.API_BASE_URL || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    if (window.location.origin && window.location.origin !== 'null') {
      return `${window.location.origin}/api`;
    }
    return 'http://localhost:3000/api';
  }

  const Auth = {
    token() {
      return localStorage.getItem(TOKEN_KEY);
    },
    user() {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch (error) {
        return null;
      }
    },
    setSession(token, user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    updateUser(user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    clear() {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(BUSINESS_KEY);
      localStorage.removeItem(BUSINESS_NAME_KEY);
    },
    selectedBusinessId() {
      const value = localStorage.getItem(BUSINESS_KEY);
      return value ? Number(value) : null;
    },
    selectedBusinessName() {
      return localStorage.getItem(BUSINESS_NAME_KEY) || '';
    },
    setSelectedBusiness(id, name) {
      if (!id) {
        localStorage.removeItem(BUSINESS_KEY);
        localStorage.removeItem(BUSINESS_NAME_KEY);
        return;
      }
      localStorage.setItem(BUSINESS_KEY, String(id));
      if (name) localStorage.setItem(BUSINESS_NAME_KEY, name);
    },
    homeFor(user) {
      if (!user) return '/login.html';
      if (user.role === 'STAFF') return '/staff/index.html';
      if (user.role === 'SUPER_ADMIN') return '/admin/businesses.html';
      return '/admin/dashboard.html';
    },
    requireAuth(roles) {
      const token = this.token();
      const user = this.user();
      if (!token || !user) {
        const redirect = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `/login.html?redirect=${redirect}`;
        return null;
      }
      if (roles && roles.length > 0 && !roles.includes(user.role)) {
        window.location.href = this.homeFor(user);
        return null;
      }
      return user;
    }
  };

  async function request(path, options = {}) {
    const { method = 'GET', body, auth = true } = options;
    const user = Auth.user();
    const superBusinessId = user?.role === 'SUPER_ADMIN' ? Auth.selectedBusinessId() : null;

    let urlString = `${apiBase()}${path.startsWith('/') ? path : `/${path}`}`;
    const url = new URL(urlString, window.location.origin);
    if (auth && method === 'GET' && superBusinessId && !url.searchParams.has('business_id')) {
      url.searchParams.set('business_id', String(superBusinessId));
    }

    let payload;
    if (body !== undefined) {
      const data = { ...body };
      if (auth && superBusinessId && data.business_id === undefined) {
        data.business_id = superBusinessId;
      }
      payload = JSON.stringify(data);
    }

    const headers = { Accept: 'application/json' };
    if (payload !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = Auth.token();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    let response;
    try {
      response = await fetch(url.toString(), {
        method,
        headers,
        body: payload,
        signal: controller.signal
      });
    } catch (error) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        throw Object.assign(new Error('Permintaan timeout. Periksa koneksi jaringan.'), { status: 0 });
      }
      throw Object.assign(new Error('Tidak dapat terhubung ke server QFlow.'), { status: 0 });
    }
    clearTimeout(timeout);

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      if (response.status === 401 && auth) {
        Auth.clear();
        if (!window.location.pathname.endsWith('login.html')) {
          window.location.href = '/login.html?expired=1';
        }
      }
      const message = data?.message || `Permintaan gagal (${response.status})`;
      const err = new Error(message);
      err.status = response.status;
      err.errors = data?.errors || null;
      throw err;
    }

    return data;
  }

  const Api = {
    request,
    get(path) {
      return request(path);
    },
    post(path, body) {
      return request(path, { method: 'POST', body });
    },
    put(path, body) {
      return request(path, { method: 'PUT', body });
    },
    del(path) {
      return request(path, { method: 'DELETE' });
    },
    login(email, password) {
      return request('/auth/login', { method: 'POST', body: { email, password }, auth: false });
    },
    register(payload) {
      return request('/auth/register', { method: 'POST', body: payload, auth: false });
    }
  };

  window.Auth = Auth;
  window.Api = Api;
  window.QFLOW_API_BASE = apiBase;
})();
