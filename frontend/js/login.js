(function () {
  const user = Auth.user();
  if (Auth.token() && user) {
    window.location.href = Auth.homeFor(user);
    return;
  }

  const form = document.getElementById('login-form');
  const alertBox = document.getElementById('login-alert');
  const submit = document.getElementById('login-submit');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const toggle = document.getElementById('password-toggle');

  if (new URLSearchParams(window.location.search).get('expired')) {
    UI.setAlert(alertBox, 'warning', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
  }

  toggle?.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    toggle.innerHTML = UI.icon(isPassword ? 'eyeOff' : 'eye');
  });

  document.querySelectorAll('.demo-account').forEach((button) => {
    button.addEventListener('click', () => {
      emailInput.value = button.dataset.email;
      passwordInput.value = button.dataset.password;
      passwordInput.focus();
      UI.toast('Akun demo terisi. Klik "Masuk ke Dashboard".', 'info');
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(alertBox, 'info', '');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      UI.setAlert(alertBox, 'error', 'Email dan password wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      UI.setAlert(alertBox, 'error', 'Format email tidak valid.');
      return;
    }

    UI.setButtonLoading(submit, true, 'Memeriksa akun...');
    try {
      const response = await Api.login(email, password);
      Auth.setSession(response.data.token, response.data.user);
      const loggedUser = response.data.user;
      if (loggedUser.role === 'CUSTOMER') {
        UI.toast('Akun pelanggan digunakan melalui aplikasi Android QFlow.', 'info');
        Auth.clear();
        UI.setAlert(alertBox, 'info', 'Akun pelanggan akan tersedia melalui aplikasi Android QFlow. Gunakan akun admin atau petugas untuk website ini.');
        return;
      }
      UI.toast(`Selamat datang, ${loggedUser.name}`, 'success');
      window.location.href = Auth.homeFor(loggedUser);
    } catch (error) {
      UI.setAlert(alertBox, 'error', error.message);
      UI.setButtonLoading(submit, false);
    }
  });
})();
