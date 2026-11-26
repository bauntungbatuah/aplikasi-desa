/* ============================================================
   views.js — Semua tampilan (view) aplikasi.
   Setiap view menerima elemen host dan merender kontennya.
   ============================================================ */

window.Views = window.Views || {};

/* ----------------------------- Dashboard ----------------------------- */
Views.dashboard = async function (host) {
  host.innerHTML =
    '<div class="grid-stats">' + skeletonCards(8) + '</div>' +
    '<div class="grid-2">' +
    '  <div class="card"><div class="card-head"><h2>Grafik Surat 12 Bulan Terakhir</h2></div><div id="dash-chart" class="chart-bars"></div></div>' +
    '  <div class="card"><div class="card-head"><h2>Aktivitas Terbaru</h2></div><div id="dash-logs"></div></div>' +
    '</div>' +
    '<div class="card"><div class="card-head"><h2>Surat Terbaru</h2></div><div id="dash-recent"></div></div>';

  function skeletonCards(n) {
    let h = '';
    for (let i = 0; i < n; i++) h += '<div class="stat"><div class="skeleton" style="height:40px;width:40px"></div><div class="skeleton" style="height:26px;width:70px;margin:12px 0 8px"></div><div class="skeleton" style="height:12px;width:100px"></div></div>';
    return h;
  }

  try {
    const data = await api('dashboard');
    const s = data.stats;
    const cards = [
      { ico: 'fa-users', cls: 'blue', val: s.totalPenduduk, lbl: 'Total Penduduk' },
      { ico: 'fa-mars', cls: 'blue', val: s.lakiLaki, lbl: 'Laki-laki' },
      { ico: 'fa-venus', cls: 'red', val: s.perempuan, lbl: 'Perempuan' },
      { ico: 'fa-users-between-lines', cls: 'amber', val: s.totalKeluarga, lbl: 'Kepala Keluarga' },
      { ico: 'fa-map-location-dot', cls: 'green', val: s.jumlahRt, lbl: 'RT Aktif' },
      { ico: 'fa-map', cls: 'green', val: s.jumlahRw, lbl: 'RW Aktif' },
      { ico: 'fa-envelope-open-text', cls: 'amber', val: s.suratHariIni, lbl: 'Surat Hari Ini' },
      { ico: 'fa-calendar-day', cls: 'blue', val: s.suratBulanIni, lbl: 'Surat Bulan Ini' }
    ];
    host.querySelector('.grid-stats').innerHTML = cards.map(c =>
      '<div class="stat"><div class="ico ' + c.cls + '"><i class="fa-solid ' + c.ico + '"></i></div><div class="val">' + c.val + '</div><div class="lbl">' + c.lbl + '</div></div>'
    ).join('');

    const max = Math.max(1, ...data.monthly.map(m => m.jumlah));
    host.querySelector('#dash-chart').innerHTML = data.monthly.map(m =>
      '<div class="bar-col"><span class="bar-num">' + m.jumlah + '</span><div class="bar" style="height:' + Math.round(m.jumlah / max * 130) + 'px"></div><span class="bar-lbl">' + m.label + '</span></div>'
    ).join('');

    host.querySelector('#dash-logs').innerHTML = data.recentLogs.length
      ? data.recentLogs.map(l =>
        '<div class="list-line"><span class="dot"></span><div><div class="t">' + esc(l.aktivitas) + '</div><div class="s">' + esc(l.keterangan || l.objek || '') + ' · ' + fmtDate(l.waktu) + '</div></div></div>').join('')
      : emptyState('Belum ada aktivitas tercatat.');

    host.querySelector('#dash-recent').innerHTML = data.recentSurat.length
      ? '<div class="table-wrap"><table><thead><tr><th>Nomor</th><th>Jenis</th><th>Penduduk</th><th>Tanggal</th><th>Petugas</th></tr></thead><tbody>' +
        data.recentSurat.map(s =>
          '<tr><td><strong>' + esc(s.nomor_surat) + '</strong></td><td>' + esc(s.jenis_surat) + '</td><td>' + esc(s.nama) + '</td><td>' + fmtDate(s.tanggal_surat) + '</td><td>' + esc(s.petugas) + '</td></tr>').join('') +
        '</tbody></table></div>'
      : emptyState('Belum ada surat yang dibuat.');
  } catch (e) {
    toast('error', e.message);
    host.innerHTML = '<div class="card">' + emptyState('Gagal memuat dashboard. ' + e.message) + '</div>';
  }
};

/* ----------------------------- Data Penduduk ----------------------------- */
Views.penduduk = function (host) {
  const st = App.state.penduduk = Object.assign({ page: 1, q: '', rt: '', rw: '', gender: '', status: '' }, App.state.penduduk || {});

  host.innerHTML =
    '<div class="card"><div class="filter-bar">' +
    '  <input type="search" id="pd-q" placeholder="Cari nama / NIK / No KK..." value="' + esc(st.q) + '">' +
    '  <select id="pd-rt"><option value="">Semua RT</option></select>' +
    '  <select id="pd-rw"><option value="">Semua RW</option></select>' +
    '  <select id="pd-gender"><option value="">Semua Kelamin</option><option value="LAKI-LAKI">Laki-laki</option><option value="PEREMPUAN">Perempuan</option></select>' +
    '  <select id="pd-status"><option value="">Semua Status</option><option value="TETAP">Tetap</option><option value="PENDATAR">Pendatar</option></select>' +
    '</div>' +
    '<div class="filter-bar" style="margin-bottom:0">' +
    (hasRole('ADMIN') ?
      '<button class="btn btn-primary" id="pd-add"><i class="fa-solid fa-plus"></i> Tambah Penduduk</button>' +
      '<button class="btn btn-navy" id="pd-import"><i class="fa-solid fa-file-import"></i> Impor CSV</button>' +
      '<button class="btn btn-ghost" id="pd-export"><i class="fa-solid fa-file-export"></i> Ekspor CSV</button>' : '') +
    '  <input type="file" id="pd-file" accept=".csv" style="display:none">' +
    '</div></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Nama</th><th>NIK</th><th>No KK</th><th>JK</th><th>RT/RW</th><th style="width:170px">Aksi</th></tr></thead><tbody id="pd-body">' + skeletonRows(6, 6) + '</tbody></table></div><div id="pd-pg"></div></div>';

  async function loadOptions() {
    try {
      const data = await api('rtrwList');
      const rts = data.items.filter(x => x.jenis === 'RT');
      const rws = data.items.filter(x => x.jenis === 'RW');
      const rtSel = host.querySelector('#pd-rt'), rwSel = host.querySelector('#pd-rw');
      rtSel.innerHTML = '<option value="">Semua RT</option>' + rts.map(x => '<option value="' + esc(x.nomor) + '" ' + (st.rt === x.nomor ? 'selected' : '') + '>RT ' + esc(x.nomor) + '</option>').join('');
      rwSel.innerHTML = '<option value="">Semua RW</option>' + rws.map(x => '<option value="' + esc(x.nomor) + '" ' + (st.rw === x.nomor ? 'selected' : '') + '>RW ' + esc(x.nomor) + '</option>').join('');
    } catch (e) { /* opsi filter RT/RW opsional */ }
  }

  async function load() {
    host.querySelector('#pd-body').innerHTML = skeletonRows(6, 6);
    try {
      const data = await api('pendudukList', { page: st.page, q: st.q, rt: st.rt, rw: st.rw, gender: st.gender, status: st.status });
      if (!data.items.length) {
        host.querySelector('#pd-body').innerHTML = '<tr><td colspan="6">' + emptyState('Tidak ada data penduduk yang cocok.') + '</td></tr>';
      } else {
        host.querySelector('#pd-body').innerHTML = data.items.map(p =>
          '<tr><td><strong>' + esc(p.nama) + '</strong><div class="muted" style="font-size:12px">' + esc(p.pekerjaan || '-') + '</div></td>' +
          '<td class="muted">' + esc(p.nik) + '</td><td class="muted">' + esc(p.no_kk) + '</td>' +
          '<td>' + (p.jenis_kelamin === 'LAKI-LAKI' ? '<span class="badge badge-blue">L</span>' : '<span class="badge badge-red">P</span>') + '</td>' +
          '<td>RT ' + esc(p.rt || '-') + ' / RW ' + esc(p.rw || '-') + '</td>' +
          '<td style="white-space:nowrap">' +
          '<button class="btn btn-ghost btn-sm" data-detail="' + p.penduduk_id + '"><i class="fa-solid fa-eye"></i></button> ' +
          (hasRole('ADMIN') ? '<button class="btn btn-navy btn-sm" data-edit="' + p.penduduk_id + '"><i class="fa-solid fa-pen-to-square"></i></button> ' +
            '<button class="btn btn-danger btn-sm" data-del="' + p.penduduk_id + '"><i class="fa-solid fa-trash"></i></button>' : '') +
          '</td></tr>').join('');
      }
      renderPagination(host.querySelector('#pd-pg'), data.total, data.page, data.limit, p => { st.page = p; load(); });
      bindRows();
    } catch (e) { toast('error', e.message); }
  }

  function bindRows() {
    host.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => showDetail(b.dataset.detail));
    host.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => showForm(b.dataset.edit));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus data penduduk ini? Data yang dihapus tidak dapat dikembalikan.', () => doDelete(b.dataset.detail), 'Hapus Data'));
  }

  async function showDetail(id) {
    try {
      const data = await api('pendudukGet', { pendudukId: id });
      const p = data.item;
      const rows = [
        ['NIK', p.nik], ['No KK', p.no_kk], ['Nama', p.nama], ['Tempat / Tgl Lahir', p.tempat_lahir + ', ' + fmtDate(p.tanggal_lahir)],
        ['Jenis Kelamin', p.jenis_kelamin], ['Agama', p.agama], ['Status Perkawinan', p.status_perkawinan],
        ['Pekerjaan', p.pekerjaan], ['Pendidikan', p.pendidikan], ['Alamat', p.alamat],
        ['RT / RW', 'RT ' + (p.rt || '-') + ' / RW ' + (p.rw || '-')],
        ['Desa / Kecamatan', (p.desa || '-') + ' / ' + (p.kecamatan || '-')],
        ['Kabupaten / Provinsi', (p.kabupaten || '-') + ' / ' + (p.provinsi || '-')], ['Status', p.status_penduduk]
      ];
      openModal({
        title: 'Detail Penduduk',
        body: '<dl class="detail-grid">' + rows.map(r => '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1] || '—') + '</dd>').join('') + '</dl>'
      });
    } catch (e) { toast('error', e.message); }
  }

  function pendudukFields(existing) {
    return [
      { name: 'nik', label: 'NIK (16 digit)', required: !existing, placeholder: '3201...' },
      { name: 'no_kk', label: 'Nomor KK (16 digit)', required: !existing, placeholder: '3201...' },
      { name: 'nama', label: 'Nama Lengkap', required: true, full: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date' },
      { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', options: [{ value: 'LAKI-LAKI', label: 'Laki-laki' }, { value: 'PEREMPUAN', label: 'Perempuan' }] },
      { name: 'agama', label: 'Agama', type: 'select', options: ['Islam', 'Kristen', 'Katholik', 'Hindu', 'Buddha', 'Konghucu'].map(v => ({ value: v, label: v })) },
      { name: 'status_perkawinan', label: 'Status Perkawinan', type: 'select', options: ['BELUM KAWIN', 'KAWIN', 'CERAI HIDUP', 'CERAI MATI'].map(v => ({ value: v, label: v })) },
      { name: 'pekerjaan', label: 'Pekerjaan' },
      { name: 'pendidikan', label: 'Pendidikan Terakhir' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', full: true },
      { name: 'rt', label: 'RT' }, { name: 'rw', label: 'RW' },
      { name: 'desa', label: 'Desa' }, { name: 'kecamatan', label: 'Kecamatan' },
      { name: 'kabupaten', label: 'Kabupaten' }, { name: 'provinsi', label: 'Provinsi' },
      { name: 'status_penduduk', label: 'Status Penduduk', type: 'select', options: [{ value: 'TETAP', label: 'Tetap' }, { value: 'PENDATAR', label: 'Pendatar' }] }
    ];
  }

  async function showForm(id) {
    let value = {};
    if (id) {
      try { value = (await api('pendudukGet', { pendudukId: id })).item; } catch (e) { return toast('error', e.message); }
    }
    formModal({
      title: id ? 'Edit Penduduk' : 'Tambah Penduduk',
      fields: pendudukFields(!!id),
      value: value,
      onSubmit: async (data) => {
        if (id) await api('pendudukUpdate', { pendudukId: id, data });
        else await api('pendudukCreate', { data });
        toast('success', 'Data penduduk tersimpan.');
        load();
      }
    });
  }

  async function doDelete(id) {
    try { await api('pendudukDelete', { pendudukId: id }); toast('success', 'Data penduduk dihapus.'); load(); }
    catch (e) { toast('error', e.message); }
  }

  // Event filter
  let debounce;
  host.querySelector('#pd-q').addEventListener('input', e => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { st.q = e.target.value; st.page = 1; load(); }, 350);
  });
  ['rt', 'rw', 'gender', 'status'].forEach(k => {
    host.querySelector('#pd-' + k).addEventListener('change', e => { st[k] = e.target.value; st.page = 1; load(); });
  });
  if (hasRole('ADMIN')) {
    host.querySelector('#pd-add').onclick = () => showForm(null);
    host.querySelector('#pd-export').onclick = async () => {
      try {
        const data = await api('pendudukExport');
        downloadCSV('penduduk-' + new Date().toISOString().slice(0, 10) + '.csv', data.headers, data.items);
        toast('success', 'CSV penduduk diunduh.');
      } catch (e) { toast('error', e.message); }
    };
    host.querySelector('#pd-import').onclick = () => host.querySelector('#pd-file').click();
    host.querySelector('#pd-file').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      const text = await file.text();
      const rows = parseCSV(text);
      try {
        const res = await api('pendudukImport', { rows: rows });
        toast('success', res.accepted + ' data diterima' + (res.rejected.length ? ', ' + res.rejected.length + ' ditolak' : '') + '.');
        load();
      } catch (err) { toast('error', err.message); }
      e.target.value = '';
    });
  }

  loadOptions();
  load();
};

/* Parser CSV sederhana (mendukung kutip) untuk impor penduduk. */
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length);
  if (!lines.length) return [];
  const headers = splitCsvLine(lines[0]).map(h => h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const cells = splitCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cells[i] || ''; });
    return obj;
  });
}
function splitCsvLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === ',' && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/* ----------------------------- Data Keluarga ----------------------------- */
Views.keluarga = function (host) {
  const st = App.state.keluarga = Object.assign({ page: 1, q: '' }, App.state.keluarga || {});
  host.innerHTML =
    '<div class="card"><div class="filter-bar">' +
    '  <input type="search" id="kl-q" placeholder="Cari No KK / Kepala Keluarga..." value="' + esc(st.q) + '">' +
    (hasRole('ADMIN') ? '<button class="btn btn-primary" id="kl-add"><i class="fa-solid fa-plus"></i> Tambah KK</button>' : '') +
    '</div></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>No KK</th><th>Kepala Keluarga</th><th>Alamat</th><th>RT/RW</th><th style="width:210px">Aksi</th></tr></thead><tbody id="kl-body">' + skeletonRows(5, 5) + '</tbody></table></div><div id="kl-pg"></div></div>';

  async function load() {
    host.querySelector('#kl-body').innerHTML = skeletonRows(5, 5);
    try {
      const data = await api('keluargaList', { page: st.page, q: st.q });
      host.querySelector('#kl-body').innerHTML = data.items.length ? data.items.map(k =>
        '<tr><td><strong>' + esc(k.no_kk) + '</strong></td><td>' + esc(k.kepala_keluarga) + '</td><td class="muted">' + esc(k.alamat) + '</td><td>RT ' + esc(k.rt || '-') + ' / RW ' + esc(k.rw || '-') + '</td>' +
        '<td style="white-space:nowrap">' +
        '<button class="btn btn-ghost btn-sm" data-members="' + esc(k.no_kk) + '">Anggota</button> ' +
        (hasRole('ADMIN') ? '<button class="btn btn-navy btn-sm" data-edit="' + k.keluarga_id + '"><i class="fa-solid fa-pen-to-square"></i></button> ' +
          '<button class="btn btn-danger btn-sm" data-del="' + k.keluarga_id + '"><i class="fa-solid fa-trash"></i></button>' : '') +
        '</td></tr>').join('')
        : '<tr><td colspan="5">' + emptyState('Belum ada data keluarga.') + '</td></tr>';
      renderPagination(host.querySelector('#kl-pg'), data.total, data.page, data.limit, p => { st.page = p; load(); });
      bind();
    } catch (e) { toast('error', e.message); }
  }

  function bind() {
    host.querySelectorAll('[data-members]').forEach(b => b.onclick = () => showMembers(b.dataset.members));
    host.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => showForm(b.dataset.edit));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus data keluarga ini? Anggota penduduk tidak ikut terhapus.', () => doDelete(b.dataset.del), 'Hapus Data'));
  }

  async function showMembers(kk) {
    try {
      const data = await api('keluargaMembers', { noKk: kk });
      openModal({
        title: 'Anggota KK ' + kk,
        body: data.items.length
          ? '<div class="table-wrap"><table><thead><tr><th>Nama</th><th>NIK</th><th>JK</th><th>Status</th></tr></thead><tbody>' +
            data.items.map(p => '<tr><td>' + esc(p.nama) + '</td><td class="muted">' + esc(p.nik) + '</td><td>' + esc(p.jenis_kelamin) + '</td><td>' + esc(p.status_perkawinan || '-') + '</td></tr>').join('') +
            '</tbody></table></div>'
          : emptyState('Belum ada penduduk dengan No KK ini.')
      });
    } catch (e) { toast('error', e.message); }
  }

  function showForm(id) {
    let value = {};
    if (id) api('keluargaGet', { keluargaId: id }).then(d => { value = d.item; render(); }).catch(e => toast('error', e.message));
    else render();
    function render() {
      formModal({
        title: id ? 'Edit Keluarga' : 'Tambah Keluarga',
        value: value,
        fields: [
          { name: 'no_kk', label: 'Nomor KK (16 digit)', required: !id },
          { name: 'kepala_keluarga', label: 'Kepala Keluarga', required: true },
          { name: 'alamat', label: 'Alamat', type: 'textarea', full: true },
          { name: 'rt', label: 'RT' }, { name: 'rw', label: 'RW' }
        ],
        onSubmit: async data => {
          if (id) await api('keluargaUpdate', { keluargaId: id, data });
          else await api('keluargaCreate', { data });
          toast('success', 'Data keluarga tersimpan.'); load();
        }
      });
    }
  }

  async function doDelete(id) {
    try { await api('keluargaDelete', { keluargaId: id }); toast('success', 'Data keluarga dihapus.'); load(); }
    catch (e) { toast('error', e.message); }
  }

  let debounce;
  host.querySelector('#kl-q').addEventListener('input', e => { clearTimeout(debounce); debounce = setTimeout(() => { st.q = e.target.value; st.page = 1; load(); }, 350); });
  if (hasRole('ADMIN')) host.querySelector('#kl-add').onclick = () => showForm(null);
  load();
};

/* ----------------------------- Data RT/RW ----------------------------- */
Views.rtrw = function (host) {
  host.innerHTML =
    '<div class="card"><div class="card-head"><h2>Daftar RT dan RW Aktif</h2>' +
    (hasRole('ADMIN') ? '<button class="btn btn-primary btn-sm" id="rt-add"><i class="fa-solid fa-plus"></i> Tambah</button>' : '') + '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>Jenis</th><th>Nomor</th><th>Ketua</th><th>Kontak</th><th>Status</th>' + (hasRole('ADMIN') ? '<th>Aksi</th>' : '') + '</tr></thead><tbody id="rt-body">' + skeletonRows(5, 5) + '</tbody></table></div></div>';

  async function load() {
    try {
      const data = await api('rtrwList');
      host.querySelector('#rt-body').innerHTML = data.items.length ? data.items.map(r =>
        '<tr><td>' + (r.jenis === 'RT' ? '<span class="badge badge-blue">RT</span>' : '<span class="badge badge-amber">RW</span>') + '</td><td><strong>' + esc(r.nomor) + '</strong></td><td>' + esc(r.nama_ketua) + '</td><td class="muted">' + esc(r.kontak || '-') + '</td><td>' + (r.status === 'AKTIF' ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-gray">Nonaktif</span>') + '</td>' +
        (hasRole('ADMIN') ? '<td style="white-space:nowrap"><button class="btn btn-navy btn-sm" data-edit="' + r.id + '"><i class="fa-solid fa-pen-to-square"></i></button> <button class="btn btn-danger btn-sm" data-del="' + r.id + '"><i class="fa-solid fa-trash"></i></button></td>' : '') +
        '</tr>').join('')
        : '<tr><td colspan="6">' + emptyState('Belum ada data RT/RW.') + '</td></tr>';
      bind();
    } catch (e) { toast('error', e.message); }
  }

  function bind() {
    host.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => showForm(b.dataset.edit));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus data ini?', () => doDelete(b.dataset.del), 'Hapus'));
  }

  function showForm(id) {
    formModal({
      title: id ? 'Edit RT/RW' : 'Tambah RT/RW',
      fields: [
        { name: 'jenis', label: 'Jenis', type: 'select', required: true, options: [{ value: 'RT', label: 'RT' }, { value: 'RW', label: 'RW' }] },
        { name: 'nomor', label: 'Nomor', required: true, placeholder: '01' },
        { name: 'nama_ketua', label: 'Nama Ketua', required: true },
        { name: 'kontak', label: 'Nomor Kontak' },
        { name: 'alamat', label: 'Alamat', type: 'textarea', full: true },
        { name: 'status', label: 'Status', type: 'select', options: [{ value: 'AKTIF', label: 'Aktif' }, { value: 'NONAKTIF', label: 'Nonaktif' }] }
      ],
      onSubmit: async data => {
        if (id) await api('rtrwUpdate', { id: id, data });
        else await api('rtrwCreate', { data });
        toast('success', 'Data RT/RW tersimpan.'); load();
      }
    });
  }
  async function doDelete(id) {
    try { await api('rtrwDelete', { id }); toast('success', 'Data dihapus.'); load(); } catch (e) { toast('error', e.message); }
  }
  if (hasRole('ADMIN')) host.querySelector('#rt-add').onclick = () => showForm(null);
  load();
};

/* ----------------------------- Pelayanan Surat (Buat Surat) ----------------------------- */
Views.surat = function (host) {
  const S = { jenisId: '', penduduk: null, jenis: [] };

  host.innerHTML =
    '<div class="grid-2">' +
    ' <div class="card"><div class="card-head"><h2><i class="fa-solid fa-file-signature"></i> Alur Pembuatan Surat</h2></div>' +
    '  <div class="form-field" style="margin-bottom:14px"><label>1. Pilih Jenis Surat</label><select id="sr-jenis"><option value="">— Memuat jenis surat —</option></select></div>' +
    '  <div class="form-field" style="margin-bottom:14px"><label>2. Cari Penduduk Pemohon</label>' +
    '    <div style="display:flex;gap:8px"><input id="sr-q" placeholder="Ketik nama / NIK lalu cari..." style="flex:1;padding:11px 13px;border-radius:12px;border:1px solid var(--line)"><button class="btn btn-navy" id="sr-search"><i class="fa-solid fa-magnifying-glass"></i> Cari</button></div>' +
    '    <div id="sr-results" style="margin-top:10px"></div></div>' +
    '  <div class="form-field" style="margin-bottom:14px"><label>3. Tanggal Surat</label><input type="date" id="sr-tanggal"></div>' +
    '  <div class="form-field" style="margin-bottom:18px"><label>Keperluan / Keterangan</label><textarea id="sr-keperluan" placeholder="Contoh: keperluan pengurusan berkas administrasi..."></textarea></div>' +
    '  <button class="btn btn-primary" id="sr-create" style="width:100%;padding:15px"><i class="fa-solid fa-floppy-disk"></i> Buat Surat Sekarang</button>' +
    ' </div>' +
    ' <div class="card"><div class="card-head"><h2>Ringkasan Pemohon</h2></div><div id="sr-summary">' + emptyState('Belum ada pemohon dipilih.') + '</div>' +
    '  <div id="sr-result" style="margin-top:18px"></div></div>' +
    '</div>';

  const tanggalInput = host.querySelector('#sr-tanggal');
  tanggalInput.value = new Date().toISOString().slice(0, 10);

  async function loadJenis() {
    try {
      const data = await api('jenisList', { aktif: '1' });
      S.jenis = data.items;
      host.querySelector('#sr-jenis').innerHTML = '<option value="">— Pilih jenis surat —</option>' +
        S.jenis.map(j => '<option value="' + j.jenis_surat_id + '">' + esc(j.nama_surat) + ' (' + esc(j.kode_surat) + ')</option>').join('');
    } catch (e) { toast('error', e.message); }
  }

  host.querySelector('#sr-jenis').addEventListener('change', e => { S.jenisId = e.target.value; });

  host.querySelector('#sr-search').onclick = async () => {
    const q = host.querySelector('#sr-q').value.trim();
    if (!q) return toast('info', 'Ketik nama atau NIK terlebih dahulu.');
    host.querySelector('#sr-results').innerHTML = '<div class="skeleton" style="height:34px"></div>';
    try {
      const data = await api('pendudukList', { q: q, limit: 8 });
      host.querySelector('#sr-results').innerHTML = data.items.length
        ? data.items.map(p => '<button class="btn btn-ghost" style="width:100%;justify-content:flex-start;margin-bottom:6px;text-align:left" data-p="' + p.penduduk_id + '"><strong>' + esc(p.nama) + '</strong> <span class="muted" style="font-size:12px">· ' + esc(p.nik) + ' · RT ' + esc(p.rt || '-') + '</span></button>').join('')
        : emptyState('Penduduk tidak ditemukan.');
      host.querySelectorAll('[data-p]').forEach(b => b.onclick = () => selectPenduduk(b.dataset.p));
    } catch (e) { toast('error', e.message); }
  };

  async function selectPenduduk(id) {
    try {
      const data = await api('pendudukGet', { pendudukId: id });
      S.penduduk = data.item;
      const p = S.penduduk;
      host.querySelector('#sr-summary').innerHTML =
        '<dl class="detail-grid">' +
        '<dt>Nama</dt><dd>' + esc(p.nama) + '</dd>' +
        '<dt>NIK</dt><dd>' + esc(p.nik) + '</dd>' +
        '<dt>No KK</dt><dd>' + esc(p.no_kk) + '</dd>' +
        '<dt>Jenis Kelamin</dt><dd>' + esc(p.jenis_kelamin) + '</dd>' +
        '<dt>Alamat</dt><dd>' + esc(p.alamat) + ' RT ' + esc(p.rt || '-') + ' / RW ' + esc(p.rw || '-') + '</dd>' +
        '<dt>Pekerjaan</dt><dd>' + esc(p.pekerjaan || '-') + '</dd></dl>';
    } catch (e) { toast('error', e.message); }
  }

  host.querySelector('#sr-create').onclick = async function () {
    if (!S.jenisId) return toast('error', 'Pilih jenis surat terlebih dahulu.');
    if (!S.penduduk) return toast('error', 'Pilih penduduk pemohon terlebih dahulu.');
    this.disabled = true;
    this.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses surat (membuka template, mengisi data, membuat PDF)...';
    try {
      const data = await api('suratCreate', {
        jenisId: S.jenisId,
        pendudukId: S.penduduk.penduduk_id,
        keperluan: host.querySelector('#sr-keperluan').value.trim(),
        tanggalSurat: host.querySelector('#sr-tanggal').value
      });
      const s = data.item;
      host.querySelector('#sr-result').innerHTML =
        '<div class="card" style="background:rgba(22,163,74,.08);border-color:rgba(22,163,74,.25);padding:18px">' +
        '<div class="badge badge-green" style="margin-bottom:10px"><i class="fa-solid fa-check"></i> Surat Selesai</div>' +
        '<h3 style="font-size:16px;margin-bottom:6px">' + esc(s.nomor_surat) + '</h3>' +
        '<p class="muted" style="font-size:13px;margin-bottom:14px">' + esc(s.jenis_surat) + ' atas nama ' + esc(s.nama) + '</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<a class="btn btn-navy btn-sm" href="' + esc(s.doc_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-file-word"></i> Buka Dokumen</a>' +
        '<a class="btn btn-primary btn-sm" href="' + esc(s.pdf_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf"></i> Buka PDF</a>' +
        '<button class="btn btn-ghost btn-sm" id="sr-print"><i class="fa-solid fa-print"></i> Cetak</button>' +
        '</div></div>';
      host.querySelector('#sr-print').onclick = () => window.open(s.pdf_url, '_blank');
      toast('success', 'Surat ' + s.nomor_surat + ' berhasil dibuat.');
    } catch (e) {
      toast('error', e.message);
    } finally {
      this.disabled = false;
      this.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Buat Surat Sekarang';
    }
  };

  loadJenis();
};

/* ----------------------------- Riwayat Surat ----------------------------- */
Views.riwayat = function (host) {
  const st = App.state.riwayat = Object.assign({ page: 1, q: '', jenis: '', petugas: '', dari: '', sampai: '' }, App.state.riwayat || {});
  host.innerHTML =
    '<div class="card"><div class="filter-bar">' +
    '  <input type="search" id="rw-q" placeholder="Cari nama / nomor surat / NIK..." value="' + esc(st.q) + '">' +
    '  <select id="rw-jenis"><option value="">Semua Jenis</option></select>' +
    '  <input type="date" id="rw-dari" value="' + esc(st.dari) + '" title="Dari tanggal">' +
    '  <input type="date" id="rw-sampai" value="' + esc(st.sampai) + '" title="Sampai tanggal">' +
    '</div></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Nomor Surat</th><th>Jenis</th><th>Pemohon</th><th>Tanggal</th><th>Petugas</th><th>Status</th><th style="width:200px">Aksi</th></tr></thead><tbody id="rw-body">' + skeletonRows(6, 6) + '</tbody></table></div><div id="rw-pg"></div></div>';

  async function loadJenis() {
    try {
      const data = await api('jenisList');
      host.querySelector('#rw-jenis').innerHTML = '<option value="">Semua Jenis</option>' +
        data.items.map(j => '<option value="' + esc(j.nama_surat) + '" ' + (st.jenis === j.nama_surat ? 'selected' : '') + '>' + esc(j.nama_surat) + '</option>').join('');
    } catch (e) {}
  }

  async function load() {
    host.querySelector('#rw-body').innerHTML = skeletonRows(6, 6);
    try {
      const data = await api('suratList', { page: st.page, q: st.q, jenis: st.jenis, dari: st.dari, sampai: st.sampai });
      host.querySelector('#rw-body').innerHTML = data.items.length ? data.items.map(s =>
        '<tr><td><strong>' + esc(s.nomor_surat) + '</strong></td><td>' + esc(s.jenis_surat) + '</td><td>' + esc(s.nama) + '<div class="muted" style="font-size:12px">' + esc(s.nik) + '</div></td><td>' + fmtDate(s.tanggal_surat) + '</td><td>' + esc(s.petugas) + '</td>' +
        '<td><span class="badge badge-green">' + esc(s.status) + '</span></td>' +
        '<td style="white-space:nowrap">' +
        '<button class="btn btn-ghost btn-sm" data-view="' + s.surat_id + '"><i class="fa-solid fa-eye"></i></button> ' +
        (s.pdf_url ? '<a class="btn btn-navy btn-sm" href="' + esc(s.pdf_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf"></i></a> ' : '') +
        (s.doc_url ? '<a class="btn btn-ghost btn-sm" href="' + esc(s.doc_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-file-word"></i></a> ' : '') +
        (hasRole('ADMIN') ? '<button class="btn btn-danger btn-sm" data-del="' + s.surat_id + '"><i class="fa-solid fa-trash"></i></button>' : '') +
        '</td></tr>').join('')
        : '<tr><td colspan="7">' + emptyState('Belum ada riwayat surat.') + '</td></tr>';
      renderPagination(host.querySelector('#rw-pg'), data.total, data.page, data.limit, p => { st.page = p; load(); });
      bind();
    } catch (e) { toast('error', e.message); }
  }

  function bind() {
    host.querySelectorAll('[data-view]').forEach(b => b.onclick = () => showDetail(b.dataset.view));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus riwayat surat ini? File di Google Drive tidak ikut terhapus.', () => doDelete(b.dataset.del), 'Hapus'));
  }

  async function showDetail(id) {
    try {
      const data = await api('suratGet', { suratId: id });
      const s = data.item;
      openModal({
        title: 'Detail Surat ' + s.nomor_surat,
        body: '<dl class="detail-grid">' +
          ['nomor_surat', 'jenis_surat', 'nama', 'nik', 'alamat', 'tanggal_surat', 'keperluan', 'petugas', 'status'].map(k =>
            '<dt>' + k.replace(/_/g, ' ') + '</dt><dd>' + esc(s[k] || '—') + '</dd>').join('') + '</dl>' +
          '<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">' +
          (s.doc_url ? '<a class="btn btn-navy btn-sm" href="' + esc(s.doc_url) + '" target="_blank" rel="noopener">Buka Dokumen</a>' : '') +
          (s.pdf_url ? '<a class="btn btn-primary btn-sm" href="' + esc(s.pdf_url) + '" target="_blank" rel="noopener">Buka PDF</a>' : '') +
          (s.pdf_url ? '<button class="btn btn-ghost btn-sm" onclick="window.open(\'' + s.pdf_url + '\',\'_blank\')">Cetak</button>' : '') +
          '</div>'
      });
    } catch (e) { toast('error', e.message); }
  }

  async function doDelete(id) {
    try { await api('suratDelete', { suratId: id }); toast('success', 'Riwayat surat dihapus.'); load(); }
    catch (e) { toast('error', e.message); }
  }

  let debounce;
  host.querySelector('#rw-q').addEventListener('input', e => { clearTimeout(debounce); debounce = setTimeout(() => { st.q = e.target.value; st.page = 1; load(); }, 350); });
  host.querySelector('#rw-jenis').addEventListener('change', e => { st.jenis = e.target.value; st.page = 1; load(); });
  host.querySelector('#rw-dari').addEventListener('change', e => { st.dari = e.target.value; st.page = 1; load(); });
  host.querySelector('#rw-sampai').addEventListener('change', e => { st.sampai = e.target.value; st.page = 1; load(); });

  loadJenis();
  load();
};

/* ----------------------------- Laporan ----------------------------- */
Views.laporan = function (host) {
  const year = new Date().getFullYear();
  host.innerHTML =
    '<div class="card"><div class="filter-bar">' +
    '  <label style="font-size:13px;font-weight:700;color:var(--navy-900)">Tahun</label>' +
    '  <select id="lp-year">' + Array.from({ length: 6 }, (_, i) => year - i).map(y => '<option ' + (y === year ? 'selected' : '') + '>' + y + '</option>').join('') + '</select>' +
    (hasRole('ADMIN') ? '<button class="btn btn-ghost" id="lp-csv"><i class="fa-solid fa-file-csv"></i> Ekspor CSV Surat</button>' : '') +
    '</div></div>' +
    '<div class="grid-stats" id="lp-cards"></div>' +
    '<div class="grid-2">' +
    '  <div class="card"><div class="card-head"><h2>Surat per Bulan</h2></div><div id="lp-bulan" class="chart-bars"></div></div>' +
    '  <div class="card"><div class="card-head"><h2>Jenis Surat Terbanyak</h2></div><div id="lp-jenis"></div></div>' +
    '</div>' +
    '<div class="card"><div class="card-head"><h2>Produktivitas Petugas</h2></div><div id="lp-petugas"></div></div>';

  async function load() {
    const y = parseInt(host.querySelector('#lp-year').value, 10);
    try {
      const [sum, bulanan, byJenis, byPetugas] = await Promise.all([
        api('laporanSummary', { tahun: y }),
        api('laporanBulanan', { tahun: y }),
        api('laporanByJenis', { tahun: y }),
        api('laporanByPetugas', { tahun: y })
      ]);
      host.querySelector('#lp-cards').innerHTML = [
        { ico: 'fa-envelope-open-text', cls: 'blue', val: sum.totalSurat, lbl: 'Total Surat Tahun ' + y },
        { ico: 'fa-calendar-day', cls: 'amber', val: sum.rataRataPerBulan, lbl: 'Rata-rata / Bulan' },
        { ico: 'fa-bolt', cls: 'green', val: sum.hariIni, lbl: 'Surat Hari Ini' },
        { ico: 'fa-chart-line', cls: 'blue', val: y, lbl: 'Periode Laporan' }
      ].map(c => '<div class="stat"><div class="ico ' + c.cls + '"><i class="fa-solid ' + c.ico + '"></i></div><div class="val">' + c.val + '</div><div class="lbl">' + c.lbl + '</div></div>').join('');

      const max = Math.max(1, ...bulanan.data.map(d => d.jumlah));
      host.querySelector('#lp-bulan').innerHTML = bulanan.data.map(d =>
        '<div class="bar-col"><span class="bar-num">' + d.jumlah + '</span><div class="bar" style="height:' + Math.round(d.jumlah / max * 130) + 'px"></div><span class="bar-lbl">' + d.bulan + '</span></div>').join('');

      host.querySelector('#lp-jenis').innerHTML = byJenis.data.length ? byJenis.data.map((d, i) =>
        '<div class="list-line"><span class="dot"></span><div style="flex:1"><div class="t">' + esc(d.nama) + '</div><div style="background:#eef2f7;border-radius:8px;height:8px;margin-top:6px"><div style="height:8px;border-radius:8px;background:var(--amber-500);width:' + Math.round(d.jumlah / byJenis.data[0].jumlah * 100) + '%"></div></div></div><strong>' + d.jumlah + '</strong></div>').join('')
        : emptyState('Belum ada data jenis surat.');

      host.querySelector('#lp-petugas').innerHTML = byPetugas.data.length ? byPetugas.data.map(d =>
        '<div class="list-line"><span class="dot" style="background:var(--blue)"></span><div class="t">' + esc(d.nama) + '</div><strong style="margin-left:auto">' + d.jumlah + ' surat</strong></div>').join('')
        : emptyState('Belum ada data petugas.');
    } catch (e) { toast('error', e.message); }
  }

  host.querySelector('#lp-year').addEventListener('change', load);
  const csvBtn = host.querySelector('#lp-csv');
  if (csvBtn) csvBtn.onclick = async () => {
    try {
      const data = await api('laporanCsv', { tahun: host.querySelector('#lp-year').value });
      downloadCSV('laporan-surat-' + data.tahun + '.csv', data.headers, data.items);
      toast('success', 'Laporan CSV diunduh.');
    } catch (e) { toast('error', e.message); }
  };
  load();
};

/* ----------------------------- Manajemen Pengguna ----------------------------- */
Views.pengguna = function (host) {
  host.innerHTML =
    '<div class="card"><div class="card-head"><h2>Daftar Akun Petugas</h2><button class="btn btn-primary btn-sm" id="us-add"><i class="fa-solid fa-plus"></i> Tambah Akun</button></div>' +
    '<div class="table-wrap"><table><thead><tr><th>Username</th><th>Nama</th><th>Role</th><th>Status</th><th>Terakhir Masuk</th><th style="width:150px">Aksi</th></tr></thead><tbody id="us-body">' + skeletonRows(5, 5) + '</tbody></table></div></div>';

  async function load() {
    try {
      const data = await api('userList');
      host.querySelector('#us-body').innerHTML = data.items.length ? data.items.map(u =>
        '<tr><td><strong>' + esc(u.username) + '</strong></td><td>' + esc(u.nama) + '</td><td><span class="badge ' + (u.role === 'SUPERADMIN' ? 'badge-amber' : u.role === 'ADMIN' ? 'badge-blue' : 'badge-gray') + '">' + esc(u.role) + '</span></td><td>' +
        (u.status === 'AKTIF' ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-red">Nonaktif</span>') + '</td><td class="muted">' + fmtDate(u.last_login) + '</td>' +
        '<td style="white-space:nowrap"><button class="btn btn-navy btn-sm" data-edit="' + u.user_id + '"><i class="fa-solid fa-pen-to-square"></i></button> ' +
        '<button class="btn btn-danger btn-sm" data-del="' + u.user_id + '"><i class="fa-solid fa-trash"></i></button></td></tr>').join('')
        : '<tr><td colspan="6">' + emptyState('Belum ada akun.') + '</td></tr>';
      bind();
    } catch (e) { toast('error', e.message); }
  }

  function bind() {
    host.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => showForm(b.dataset.edit));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus akun ini?', () => doDelete(b.dataset.del), 'Hapus Akun'));
  }

  function showForm(id) {
    let value = {};
    if (id) {
      api('userList').then(d => { value = d.items.find(u => u.user_id === id) || {}; render(); }).catch(e => toast('error', e.message));
    } else render();
    function render() {
      formModal({
        title: id ? 'Edit Akun' : 'Tambah Akun',
        value: value,
        fields: [
          { name: 'username', label: 'Username', required: !id, placeholder: 'mis. budi.petugas' },
          { name: 'nama', label: 'Nama Lengkap', required: true },
          { name: 'role', label: 'Role', type: 'select', required: true, options: [{ value: 'PETUGAS', label: 'Petugas' }, { value: 'ADMIN', label: 'Admin Desa' }, { value: 'SUPERADMIN', label: 'Super Admin' }] },
          { name: 'status', label: 'Status', type: 'select', options: [{ value: 'AKTIF', label: 'Aktif' }, { value: 'NONAKTIF', label: 'Nonaktif' }] },
          { name: 'password', label: id ? 'Ganti Password (kosongkan bila tidak diubah)' : 'Password Awal', type: 'password', full: true, placeholder: 'Minimal 6 karakter' }
        ],
        onSubmit: async data => {
          if (id) await api('userUpdate', { userId: id, nama: data.nama, role: data.role, status: data.status, password: data.password || undefined });
          else await api('userCreate', { username: data.username, nama: data.nama, role: data.role, password: data.password });
          toast('success', 'Akun tersimpan.'); load();
        }
      });
    }
  }
  async function doDelete(id) {
    try { await api('userDelete', { userId: id }); toast('success', 'Akun dihapus.'); load(); } catch (e) { toast('error', e.message); }
  }
  host.querySelector('#us-add').onclick = () => showForm(null);
  load();
};

/* ----------------------------- Pengaturan (Jenis Surat & Nomor) ----------------------------- */
Views.pengaturan = function (host) {
  host.innerHTML =
    '<div class="card"><div class="card-head"><h2>Jenis Surat & Template Google Docs</h2><button class="btn btn-primary btn-sm" id="jn-add"><i class="fa-solid fa-plus"></i> Tambah Jenis</button></div>' +
    '<div class="table-wrap"><table><thead><tr><th>Nama Surat</th><th>Kode</th><th>Template Doc ID</th><th>Status</th><th style="width:150px">Aksi</th></tr></thead><tbody id="jn-body">' + skeletonRows(4, 4) + '</tbody></table></div></div>' +
    '<div class="card"><div class="card-head"><h2>Counter Nomor Surat</h2><button class="btn btn-danger btn-sm" id="jn-reset"><i class="fa-solid fa-rotate-left"></i> Reset Tahun Berjalan</button></div><div id="jn-counters"></div></div>';

  async function load() {
    try {
      const data = await api('jenisList');
      host.querySelector('#jn-body').innerHTML = data.items.length ? data.items.map(j =>
        '<tr><td><strong>' + esc(j.nama_surat) + '</strong><div class="muted" style="font-size:12px">' + esc(j.deskripsi || '') + '</div></td><td><span class="badge badge-blue">' + esc(j.kode_surat) + '</span></td><td class="muted" style="font-size:12px">' + esc(j.template_doc_id || '<span style="color:var(--red)">belum diisi</span>') + '</td><td>' +
        (j.status === 'AKTIF' ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-gray">Nonaktif</span>') + '</td>' +
        '<td style="white-space:nowrap"><button class="btn btn-navy btn-sm" data-edit="' + j.jenis_surat_id + '"><i class="fa-solid fa-pen-to-square"></i></button> ' +
        '<button class="btn btn-danger btn-sm" data-del="' + j.jenis_surat_id + '"><i class="fa-solid fa-trash"></i></button></td></tr>').join('')
        : '<tr><td colspan="5">' + emptyState('Belum ada jenis surat.') + '</td></tr>';
      bind();
      const c = await api('nomorStats');
      host.querySelector('#jn-counters').innerHTML = c.items.length ? c.items.map(x =>
        '<div class="list-line"><span class="dot"></span><div class="t">' + esc(x.key) + '</div><strong style="margin-left:auto">Terpakai: ' + x.value + '</strong></div>').join('')
        : emptyState('Belum ada nomor terpakai.');
    } catch (e) { toast('error', e.message); }
  }

  function bind() {
    host.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => showForm(b.dataset.edit));
    host.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus jenis surat ini?', () => doDelete(b.dataset.del), 'Hapus'));
  }

  function showForm(id) {
    let value = {};
    if (id) { api('jenisList').then(d => { value = d.items.find(j => j.jenis_surat_id === id) || {}; render(); }).catch(e => toast('error', e.message)); } else render();
    function render() {
      formModal({
        title: id ? 'Edit Jenis Surat' : 'Tambah Jenis Surat',
        value: value,
        fields: [
          { name: 'nama_surat', label: 'Nama Surat', required: true, placeholder: 'Surat Keterangan Domisili' },
          { name: 'kode_surat', label: 'Kode Surat', required: true, placeholder: 'DOM' },
          { name: 'template_doc_id', label: 'Google Docs Template ID', full: true, placeholder: 'Salin ID dari URL Google Docs template' },
          { name: 'deskripsi', label: 'Deskripsi', type: 'textarea', full: true },
          { name: 'status', label: 'Status', type: 'select', options: [{ value: 'AKTIF', label: 'Aktif' }, { value: 'NONAKTIF', label: 'Nonaktif' }] }
        ],
        onSubmit: async data => {
          if (id) await api('jenisUpdate', { id: id, data });
          else await api('jenisCreate', { data });
          toast('success', 'Jenis surat tersimpan.'); load();
        }
      });
    }
  }
  async function doDelete(id) { try { await api('jenisDelete', { id }); toast('success', 'Jenis dihapus.'); load(); } catch (e) { toast('error', e.message); } }

  host.querySelector('#jn-add').onclick = () => showForm(null);
  host.querySelector('#jn-reset').onclick = () => confirmBox('Reset counter nomor surat tahun berjalan ke 0? Nomor surat lama tidak berubah.', async () => {
    try { await api('nomorReset', {}); toast('success', 'Counter direset.'); load(); } catch (e) { toast('error', e.message); }
  }, 'Reset Counter');
  load();
};

/* ----------------------------- Profil Desa ----------------------------- */
Views.profil = function (host) {
  host.innerHTML = '<div class="card"><div class="card-head"><h2>Profil Desa & Kop Surat</h2></div><form id="pf-form" class="form-grid"></form><div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" id="pf-save"><i class="fa-solid fa-floppy-disk"></i> Simpan Profil</button></div></div>';

  const fields = [
    { name: 'nama_desa', label: 'Nama Desa' },
    { name: 'nama_kecamatan', label: 'Kecamatan' },
    { name: 'nama_kabupaten', label: 'Kabupaten' },
    { name: 'nama_provinsi', label: 'Provinsi' },
    { name: 'nama_kepala_desa', label: 'Nama Kepala Desa' },
    { name: 'jabatan_kepala_desa', label: 'Jabatan Kepala Desa' },
    { name: 'kode_desa', label: 'Kode Surat Desa (mis. DS)' },
    { name: 'telepon', label: 'Nomor Telepon' },
    { name: 'email', label: 'Email' },
    { name: 'alamat_kantor', label: 'Alamat Kantor', type: 'textarea', full: true },
    { name: 'footer_surat', label: 'Footer / Keterangan Surat', type: 'textarea', full: true },
    { name: 'nomor_format', label: 'Format Nomor Surat', full: true, placeholder: '{NO}/{KODE}/{TAHUN}' }
  ];

  async function load() {
    try {
      const data = await api('settingGet');
      const s = data.settings;
      host.querySelector('#pf-form').innerHTML = fields.map(f => {
        const v = s[f.name] != null ? s[f.name] : '';
        const control = f.type === 'textarea'
          ? '<textarea name="' + f.name + '">' + esc(v) + '</textarea>'
          : '<input name="' + f.name + '" value="' + esc(v) + '">';
        return '<label class="form-field' + (f.full ? ' full' : '') + '"><span>' + esc(f.label) + '</span>' + control + '</label>';
      }).join('');
    } catch (e) { toast('error', e.message); }
  }

  host.querySelector('#pf-save').onclick = async () => {
    const form = host.querySelector('#pf-form');
    const data = {};
    new FormData(form).forEach((v, k) => data[k] = String(v).trim());
    try { await api('settingSave', { data }); toast('success', 'Profil desa tersimpan.'); }
    catch (e) { toast('error', e.message); }
  };
  load();
};

/* ----------------------------- Backup Data ----------------------------- */
Views.backup = function (host) {
  host.innerHTML =
    '<div class="card"><div class="card-head"><h2>Backup Data ke Google Drive</h2>' +
    (hasRole('ADMIN') ? '<button class="btn btn-primary" id="bk-now"><i class="fa-solid fa-cloud-arrow-up"></i> Backup Sekarang</button>' : '') + '</div>' +
    '<p class="muted" style="font-size:13px;line-height:1.7;margin-bottom:14px">Setiap backup menyimpan seluruh sheet (penduduk, keluarga, surat, RT/RW, pengguna, pengaturan) menjadi berkas CSV di folder Drive <strong>Backup Sistem</strong>. Backup otomatis harian dapat dipasang lewat fungsi <code>installBackupTrigger()</code> di Apps Script (lihat INSTALL.md).</p>' +
    '<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Status</th><th>Keterangan</th><th>Berkas</th></tr></thead><tbody id="bk-body">' + skeletonRows(4, 4) + '</tbody></table></div></div>';

  async function load() {
    try {
      const data = await api('backupList');
      host.querySelector('#bk-body').innerHTML = data.items.length ? data.items.map(b =>
        '<tr><td>' + fmtDate(b.waktu) + '</td><td><span class="badge ' + (b.status === 'SUKSES' ? 'badge-green' : 'badge-red') + '">' + esc(b.status) + '</span></td><td class="muted">' + esc(b.keterangan) + '</td><td>' +
        (b.file_url ? '<a class="btn btn-ghost btn-sm" href="' + esc(b.file_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-link"></i> Buka</a>' : '—') + '</td></tr>').join('')
        : '<tr><td colspan="4">' + emptyState('Belum ada riwayat backup.') + '</td></tr>';
    } catch (e) { toast('error', e.message); }
  }
  const btn = host.querySelector('#bk-now');
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Membuat backup...';
    try { await api('backupCreate'); toast('success', 'Backup berhasil dibuat di Google Drive.'); load(); }
    catch (e) { toast('error', e.message); }
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Backup Sekarang';
  };
  load();
};
