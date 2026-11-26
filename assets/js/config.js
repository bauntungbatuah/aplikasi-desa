/**
 * config.js — Konfigurasi frontend.
 *
 * ISI nilai API_URL dengan URL Web App Google Apps Script Anda
 * (lihat INSTALL.md bagian "Menghubungkan Frontend dan Backend").
 *
 * Catatan keamanan: file ini terbuka (GitHub Pages). JANGAN taruh password,
 * token, atau rahasia di sini. Yang disimpan hanya URL endpoint publik;
 * seluruh verifikasi dilakukan di backend Apps Script.
 */
const APP_CONFIG = {
  // Contoh format: https://script.google.com/macros/s/AKfycbxxxxxxxxxxxx/exec
  API_URL: 'https://script.google.com/macros/s/AKfycby4W6yi3r_eT5VMlBOa3z7MzH5j_MOj-capAGqJB21jidrPTciKPNj2ck32kir7cyqx/exec',

  APP_NAME: 'Sistem Administrasi Desa',
  APP_VERSION: '1.0.0',

  // Jumlah baris per halaman di tabel frontend
  PAGE_SIZE: 10
};
