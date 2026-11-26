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
  API_URL: 'https://script.google.com/macros/s/AKfycbzIRa5gUtTPcn6lZRn2RKz66XgPMrWnv5mQr1B3iHtQSPTzl0Dm4vr600U2rXjYe8dK/exec',

  APP_NAME: 'Sistem Administrasi Desa',
  APP_VERSION: '1.0.0',

  // Jumlah baris per halaman di tabel frontend
  PAGE_SIZE: 10
};
