/* login.js — Logika halaman masuk. Verifikasi dilakukan backend (authLogin). */
(function () {
  const form = document.getElementById('login-form');
  const btn = document.getElementById('btn-login');
  const errBox = document.getElementById('login-error');
  const warnBox = document.getElementById('config-warning');

  if (!APP_CONFIG.API_URL || APP_CONFIG.API_URL.indexOf('ISI_') === 0) {
    warnBox.classList.remove('hidden');
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errBox.classList.add('hidden');
    btn.disabled = true;
    btn.querySelector('.btn-label').classList.add('hidden');
    btn.querySelector('.spinner').classList.remove('hidden');

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    try {
      const res = await fetch(APP_CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'authLogin', username: username, password: password })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Login gagal.');

      sessionStorage.setItem('token', json.data.session.token);
      sessionStorage.setItem('user', JSON.stringify(json.data.profile));
      window.location.href = 'index.html';
    } catch (err) {
      errBox.textContent = err.message || 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
      errBox.classList.remove('hidden');
      btn.disabled = false;
      btn.querySelector('.btn-label').classList.remove('hidden');
      btn.querySelector('.spinner').classList.add('hidden');
    }
  });
})();
