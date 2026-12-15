(function () {
  const user = Auth.requireAuth(['SUPER_ADMIN', 'BUSINESS_ADMIN']);
  if (!user) return;

  const els = {
    form: document.getElementById('account-form'),
    name: document.getElementById('account-name'),
    email: document.getElementById('account-email'),
    phone: document.getElementById('account-phone'),
    role: document.getElementById('account-role'),
    current: document.getElementById('account-current'),
    newPassword: document.getElementById('account-new'),
    confirm: document.getElementById('account-confirm'),
    alert: document.getElementById('account-alert'),
    submit: document.getElementById('account-submit'),
    metaRole: document.getElementById('account-meta-role'),
    metaBusiness: document.getElementById('account-meta-business')
  };

  els.name.value = user.name || '';
  els.email.value = user.email || '';
  els.phone.value = user.phone || '';
  els.role.value = UI.roleLabel(user.role);
  els.metaRole.textContent = UI.roleLabel(user.role);
  els.metaBusiness.textContent = user.business_name || 'Semua usaha';

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    UI.setAlert(els.alert, 'error', '');

    const name = els.name.value.trim();
    const email = els.email.value.trim().toLowerCase();
    const phone = els.phone.value.trim();
    const currentPassword = els.current.value;
    const newPassword = els.newPassword.value;
    const confirmPassword = els.confirm.value;

    if (!name || !email) {
      UI.setAlert(els.alert, 'error', 'Nama dan email wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      UI.setAlert(els.alert, 'error', 'Format email tidak valid.');
      return;
    }
    if (newPassword && newPassword.length < 8) {
      UI.setAlert(els.alert, 'error', 'Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      UI.setAlert(els.alert, 'error', 'Konfirmasi password baru tidak sama.');
      return;
    }

    const emailChanged = email !== String(user.email || '').toLowerCase();
    if ((emailChanged || newPassword) && !currentPassword) {
      UI.setAlert(els.alert, 'error', 'Password saat ini wajib diisi untuk mengubah email atau password.');
      return;
    }

    const payload = { name, email, phone };
    if (newPassword) {
      payload.current_password = currentPassword;
      payload.new_password = newPassword;
    } else if (emailChanged) {
      payload.current_password = currentPassword;
    }

    UI.setButtonLoading(els.submit, true, 'Menyimpan...');
    try {
      const response = await Api.put('/auth/account', payload);
      Auth.updateUser(response.data.user);
      UI.toast(response.message, 'success');
      els.current.value = '';
      els.newPassword.value = '';
      els.confirm.value = '';
      setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      UI.setAlert(els.alert, 'error', error.message);
    } finally {
      UI.setButtonLoading(els.submit, false);
    }
  });
})();
