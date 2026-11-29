// =============================================
// UTILS - Format helpers
// =============================================

function formatRupiah(angka) {
  if (isNaN(angka)) return 'Rp 0';
  return 'Rp ' + Math.round(angka).toLocaleString('id-ID');
}

function parseRupiah(str) {
  return parseInt(str.replace(/[^0-9]/g, '')) || 0;
}

function formatTanggal(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatWaktu(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatTanggalPendek(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function noTransaksi() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `TRX-${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}-${Date.now().toString(36).toUpperCase()}`;
}

function showToast(msg, type = 'success', duration = 2500) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type] || ''}</span> ${msg}`;
  container.appendChild(el);
  setTimeout(() => { el.style.animation = 'none'; el.style.opacity = '0'; el.style.transform = 'translateX(100%)'; el.style.transition = 'all 0.3s'; setTimeout(() => el.remove(), 300); }, duration);
}

function confirm2(msg, onYes) {
  if (window.confirm(msg)) onYes();
}

function getEmoji(kategori) {
  const map = { 'Makanan': '🍛', 'Minuman': '🥤', 'Snack': '🍿', 'Lainnya': '📦' };
  return map[kategori] || '📦';
}
