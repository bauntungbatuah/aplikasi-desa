/* ============================================================
   core.js — Inti aplikasi: autentikasi, API, menu, modal, toast,
   tabel, pagination, dan utilitas bersama.
   ============================================================ */

const App = {
  token: sessionStorage.getItem('token') || '',
  user: (() => { try { return JSON.parse(sessionStorage.getItem('user') || 'null'); } catch (e) { return null; } })(),
  state: {},
  current: 'dashboard'
};

const MENU = [
  { id: 'dashboard', label: 'Dashboard', icon: 'fa-gauge-high', roles: ['SUPERADMIN', 'ADMIN', 'PETUGAS'], sub: 'Ringkasan pelayanan desa' },
  { id: 'penduduk', label: 'Data Penduduk', icon: 'fa-users', roles: ['SUPERADMIN', 'ADMIN', 'PETUGAS'], sub: 'Data induk penduduk desa' },
  { id: 'keluarga', label: 'Data Keluarga', icon: 'fa-users-between-lines', roles: ['SUPERADMIN', 'ADMIN', 'PETUGAS'], sub: 'Data nomor kepala keluarga (KK)' },
  { id: 'rtrw', label: 'Data RT/RW', icon: 'fa-map-location-dot', roles: ['SUPERADMIN', 'ADMIN'], sub: 'Struktur RT dan RW aktif' },
  { id: 'surat', label: 'Pelayanan Surat', icon: 'fa-file-signature', roles: ['SUPERADMIN', 'ADMIN', 'PETUGAS'], sub: 'Buat surat otomatis dari template' },
  { id: 'riwayat', label: 'Riwayat Surat', icon: 'fa-clock-rotate-left', roles: ['SUPERADMIN', 'ADMIN', 'PETUGAS'], sub: 'Arsip surat yang pernah dibuat' },
  { id: 'laporan', label: 'Laporan', icon: 'fa-chart-column', roles: ['SUPERADMIN', 'ADMIN'], sub: 'Rekap pelayanan surat' },
  { id: 'pengguna', label: 'Manajemen Pengguna', icon: 'fa-user-shield', roles: ['SUPERADMIN'], sub: 'Akun petugas dan hak akses' },
  { id: 'pengaturan', label: 'Pengaturan', icon: 'fa-sliders', roles: ['SUPERADMIN', 'ADMIN'], sub: 'Jenis surat dan format nomor' },
  { id: 'profil', label: 'Profil Desa', icon: 'fa-building-landmark', roles: ['SUPERADMIN', 'ADMIN'], sub: 'Identitas desa dan kop surat' },
  { id: 'backup', label: 'Backup Data', icon: 'fa-database', roles: ['SUPERADMIN', 'ADMIN'], sub: 'Salinan data ke Google Drive' }
];

/* ----------------------------- API ----------------------------- */
async function api(action, data) {
  if (!APP_CONFIG.API_URL || APP_CONFIG.API_URL.indexOf('ISI_') === 0) {
    throw new Error('URL backend belum diisi pada assets/js/config.js.');
  }
  const payload = Object.assign({ action: action }, data || {});
  if (App.token) payload.token = App.token;

  let res;
  try {
    res = await fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  let json;
  try { json = await res.json(); } catch (e) { throw new Error('Respons server tidak valid.'); }

  if (!json.success) {
    if (json.errorCode === 'AUTH_DENIED' || json.errorCode === 'AUTH_EXPIRED') {
      sessionStorage.clear();
      window.location.href = 'login.html';
      throw new Error('Sesi berakhir. Silakan masuk ulang.');
    }
    throw new Error(json.message || 'Terjadi kesalahan pada server.');
  }
  return json.data;
}

/* ----------------------------- Util DOM ----------------------------- */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return esc(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return dd + '/' + mm + '/' + d.getFullYear();
}

function hasRole() {
  if (!App.user) return false;
  const level = { SUPERADMIN: 3, ADMIN: 2, PETUGAS: 1 };
  const min = Math.min.apply(null, Array.prototype.map.call(arguments, r => level[r] || 0));
  return (level[App.user.role] || 0) >= min;
}

/* ----------------------------- Toast ----------------------------- */
function toast(type, msg) {
  const root = document.getElementById('toast-root');
  const icons = { success: 'fa-check-circle', error: 'fa-xmark-circle', info: 'fa-info-circle' };
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.innerHTML = '<i class="fa-solid ' + (icons[type] || icons.info) + '"></i><span>' + esc(msg) + '</span>';
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, 3200);
}

/* ----------------------------- Modal ----------------------------- */
function openModal(opts) {
  const root = document.getElementById('modal-root');
  root.innerHTML =
    '<div class="modal-backdrop"></div>' +
    '<div class="modal-box">' +
    '  <div class="modal-head"><h3>' + esc(opts.title) + '</h3>' +
    '  <button class="modal-close" data-close><i class="fa-solid fa-xmark"></i></button></div>' +
    '  <div class="modal-body">' + (opts.body || '') + '</div>' +
    (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
    '</div>';
  root.classList.add('open');
  root.querySelector('[data-close]').onclick = closeModal;
  root.querySelector('.modal-backdrop').onclick = closeModal;
  if (opts.onMount) opts.onMount(root.querySelector('.modal-body'));
}
function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.remove('open');
  root.innerHTML = '';
}

function confirmBox(message, onOk, okLabel) {
  openModal({
    title: 'Konfirmasi',
    body: '<p style="font-size:14px;line-height:1.7">' + esc(message) + '</p>',
    footer:
      '<button class="btn btn-ghost" data-batal>Batal</button>' +
      '<button class="btn btn-danger" data-ok>' + esc(okLabel || 'Ya, Lanjutkan') + '</button>',
    onMount(body) {
      body.parentElement.querySelector('[data-batal]').onclick = closeModal;
      body.parentElement.querySelector('[data-ok]').onclick = function () { closeModal(); onOk(); };
    }
  });
}

/**
 * Form modal generik.
 * fields: [{name,label,type,options,required,placeholder,full}]
 */
function formModal(opts) {
  const value = opts.value || {};
  const fieldsHtml = opts.fields.map(f => {
    const v = value[f.name] != null ? value[f.name] : '';
    let control;
    if (f.type === 'select') {
      control = '<select name="' + f.name + '" ' + (f.required ? 'required' : '') + '>' +
        '<option value="">— Pilih —</option>' +
        f.options.map(o => '<option value="' + esc(o.value) + '" ' + (String(v) === String(o.value) ? 'selected' : '') + '>' + esc(o.label) + '</option>').join('') +
        '</select>';
    } else if (f.type === 'textarea') {
      control = '<textarea name="' + f.name + '" placeholder="' + esc(f.placeholder || '') + '" ' + (f.required ? 'required' : '') + '>' + esc(v) + '</textarea>';
    } else {
      control = '<input type="' + (f.type || 'text') + '" name="' + f.name + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '" ' + (f.required ? 'required' : '') + '>';
    }
    return '<label class="form-field' + (f.full ? ' full' : '') + '"><span>' + esc(f.label) + (f.required ? ' <span style="color:var(--red)">*</span>' : '') + '</span>' + control + '</label>';
  }).join('');

  openModal({
    title: opts.title,
    body: '<form id="dynamic-form" class="form-grid" onsubmit="return false">' + fieldsHtml + '</form>',
    footer:
      '<button class="btn btn-ghost" data-batal>Batal</button>' +
      '<button class="btn btn-primary" data-save><i class="fa-solid fa-floppy-disk"></i> ' + esc(opts.submitLabel || 'Simpan') + '</button>',
    onMount(body) {
      const modal = body.parentElement;
      modal.querySelector('[data-batal]').onclick = closeModal;
      modal.querySelector('[data-save]').onclick = async function () {
        const form = body.querySelector('#dynamic-form');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const data = {};
        new FormData(form).forEach((val, key) => { data[key] = String(val).trim(); });
        const btn = this;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...';
        try { await opts.onSubmit(data); closeModal(); }
        catch (err) { toast('error', err.message); btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> ' + esc(opts.submitLabel || 'Simpan'); }
      };
    }
  });
}

/* ----------------------------- Tabel & pagination ----------------------------- */
function skeletonRows(cols, rows) {
  let html = '';
  for (let r = 0; r < (rows || 5); r++) {
    html += '<tr>' + Array.from({ length: cols }, () => '<td><div class="skeleton" style="height:16px"></div></td>').join('') + '</tr>';
  }
  return html;
}

function emptyState(msg) {
  return '<div class="empty"><i class="fa-solid fa-inbox"></i><p>' + esc(msg || 'Belum ada data.') + '</p></div>';
}

function renderPagination(host, total, page, limit, onPage) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  let btns = '';
  for (let p = 1; p <= totalPages; p++) {
    if (totalPages > 7 && p > 2 && p < totalPages - 1 && Math.abs(p - page) > 1) {
      if (btns.indexOf('…') < 0) btns += '<span style="padding:0 6px;color:var(--muted)">…</span>';
      continue;
    }
    btns += '<button class="page-btn' + (p === page ? ' active' : '') + '" data-page="' + p + '">' + p + '</button>';
  }
  host.innerHTML =
    '<div class="pagination"><span class="info">Total ' + total + ' data · Halaman ' + page + ' dari ' + totalPages + '</span>' +
    '<div class="pages"><button class="page-btn" data-page="' + Math.max(1, page - 1) + '"><i class="fa-solid fa-chevron-left"></i></button>' +
    btns +
    '<button class="page-btn" data-page="' + Math.min(totalPages, page + 1) + '"><i class="fa-solid fa-chevron-right"></i></button></div></div>';
  host.querySelectorAll('.page-btn').forEach(b => {
    b.onclick = () => { onPage(parseInt(b.dataset.page, 10)); };
  });
}

function downloadCSV(filename, headers, rows) {
  const escCell = v => {
    let s = v == null ? '' : String(v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [headers.join(',')].concat(rows.map(r => headers.map(h => escCell(r[h])).join(',')));
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}

/* ----------------------------- Navigasi & boot ----------------------------- */
function renderMenu() {
  const nav = document.getElementById('menu-list');
  const role = App.user ? App.user.role : '';
  nav.innerHTML = MENU.filter(m => m.roles.includes(role)).map(m =>
    '<a class="menu-item' + (m.id === App.current ? ' active' : '') + '" href="#/' + m.id + '" data-id="' + m.id + '"><i class="fa-solid ' + m.icon + '"></i>' + m.label + '</a>'
  ).join('');
  nav.querySelectorAll('.menu-item').forEach(a => {
    a.onclick = () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-overlay').classList.remove('show');
    };
  });
}

function setTitle(id) {
  const m = MENU.find(x => x.id === id) || { label: 'Dashboard', sub: '' };
  document.getElementById('page-title').textContent = m.label;
  document.getElementById('page-subtitle').textContent = m.sub;
}

function route() {
  const hash = (location.hash || '#/dashboard').replace('#/', '');
  const allowed = (MENU.find(m => m.id === hash) || { roles: [] }).roles;
  if (!App.user || !allowed.includes(App.user.role)) {
    document.getElementById('view').innerHTML = '<div class="card">' + emptyState('Anda tidak memiliki akses ke halaman ini.') + '</div>';
    return;
  }
  App.current = hash;
  renderMenu();
  setTitle(hash);
  const view = window.Views && Views[hash];
  const host = document.getElementById('view');
  if (view) view(host);
  else host.innerHTML = '<div class="card">' + emptyState('Halaman belum tersedia.') + '</div>';
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.token || !App.user) { location.href = 'login.html'; return; }

  document.getElementById('user-name').textContent = App.user.nama || App.user.username;
  document.getElementById('user-role').textContent = App.user.role;
  document.getElementById('user-avatar').textContent = (App.user.nama || App.user.username || 'A').charAt(0).toUpperCase();

  try {
    const data = await api('authMe');
    App.user = data.profile;
    sessionStorage.setItem('user', JSON.stringify(App.user));
    document.getElementById('user-name').textContent = App.user.nama || App.user.username;
    document.getElementById('user-role').textContent = App.user.role;
  } catch (e) { /* pesan error di-handle oleh api() saat sesi tidak valid */ }

  document.getElementById('btn-menu').onclick = () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('show');
  };
  document.getElementById('sidebar-close').onclick = () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('show');
  };
  document.getElementById('sidebar-overlay').onclick = () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('show');
  };
  document.getElementById('btn-logout').onclick = async () => {
    try { await api('authLogout'); } catch (e) {}
    sessionStorage.clear();
    location.href = 'login.html';
  };

  window.addEventListener('hashchange', route);
  route();
});
