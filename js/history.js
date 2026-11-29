// =============================================
// HISTORY - Riwayat Transaksi
// =============================================

function renderHistory() {
  const tbody = document.getElementById('history-tbody');
  const statsEl = document.getElementById('history-stats');
  if (!tbody) return;

  let transaksi = DB.get(DB.TRANSAKSI, []);

  // Filter tanggal
  const filterVal = document.getElementById('filter-history')?.value || 'semua';
  const now = new Date();

  if (filterVal === 'hari') {
    const today = now.toDateString();
    transaksi = transaksi.filter(t => new Date(t.createdAt).toDateString() === today);
  } else if (filterVal === 'minggu') {
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    transaksi = transaksi.filter(t => new Date(t.createdAt) >= weekAgo);
  } else if (filterVal === 'bulan') {
    transaksi = transaksi.filter(t => {
      const d = new Date(t.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }

  // Stats
  if (statsEl) {
    const totalPendapatan = transaksi.reduce((s, t) => s + t.grandTotal, 0);
    const totalItem = transaksi.reduce((s, t) => s + t.items.reduce((ss, i) => ss + i.qty, 0), 0);
    const rataRata = transaksi.length > 0 ? Math.round(totalPendapatan / transaksi.length) : 0;

    statsEl.innerHTML = `
      <div class="stat-card green">
        <div class="stat-icon">💰</div>
        <div><div class="stat-value">${formatRupiah(totalPendapatan)}</div><div class="stat-label">Total Pendapatan</div></div>
      </div>
      <div class="stat-card blue">
        <div class="stat-icon">🧾</div>
        <div><div class="stat-value">${transaksi.length}</div><div class="stat-label">Total Transaksi</div></div>
      </div>
      <div class="stat-card yellow">
        <div class="stat-icon">📦</div>
        <div><div class="stat-value">${totalItem}</div><div class="stat-label">Item Terjual</div></div>
      </div>
      <div class="stat-card red">
        <div class="stat-icon">📊</div>
        <div><div class="stat-value">${formatRupiah(rataRata)}</div><div class="stat-label">Rata-rata/Transaksi</div></div>
      </div>
    `;
  }

  if (transaksi.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted)">
      🧾 Belum ada transaksi pada periode ini
    </td></tr>`;
    return;
  }

  tbody.innerHTML = transaksi.map(t => `
    <tr>
      <td><span style="font-family:monospace; font-size:0.8rem">${t.id}</span></td>
      <td>${formatTanggalPendek(t.createdAt)}<br><span style="font-size:0.75rem; color:var(--text-muted)">${formatWaktu(t.createdAt)}</span></td>
      <td>${t.items.map(i => `${i.nama} (${i.qty})`).join(', ')}</td>
      <td style="text-align:center">${t.items.reduce((s, i) => s + i.qty, 0)}</td>
      <td style="text-align:right; color:var(--primary); font-weight:700">${formatRupiah(t.grandTotal)}</td>
      <td style="text-align:right"><span class="badge badge-success">${formatRupiah(t.kembalian)}</span></td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="lihatDetail('${t.id}')">👁 Detail</button>
      </td>
    </tr>
  `).join('');
}

function lihatDetail(id) {
  const t = (DB.get(DB.TRANSAKSI, [])).find(x => x.id === id);
  if (!t) return;
  const settings = getSettings();
  tampilStruk(t, settings);
}

function hapusSemuaTransaksi() {
  confirm2('Hapus SEMUA data transaksi? Tindakan ini tidak bisa dibatalkan!', () => {
    DB.set(DB.TRANSAKSI, []);
    renderHistory();
    showToast('Semua transaksi dihapus', 'info');
  });
}
