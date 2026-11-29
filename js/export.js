// =============================================
// EXPORT - Export laporan ke Excel (.xlsx)
// =============================================

function exportExcel(periode = 'Semua') {
  const semua = DB.get(DB.TRANSAKSI, []);
  const settings = getSettings();

  if (semua.length === 0) { showToast('Tidak ada data transaksi!', 'warning'); return; }

  let transaksi = semua;
  let judulPeriode = 'Semua Waktu';

  const now = new Date();

  if (periode === 'hari') {
    const today = now.toDateString();
    transaksi = semua.filter(t => new Date(t.createdAt).toDateString() === today);
    judulPeriode = formatTanggal(now.toISOString());
  } else if (periode === 'minggu') {
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    transaksi = semua.filter(t => new Date(t.createdAt) >= weekAgo);
    judulPeriode = `7 Hari Terakhir`;
  } else if (periode === 'bulan') {
    transaksi = semua.filter(t => {
      const d = new Date(t.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    judulPeriode = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  if (transaksi.length === 0) { showToast('Tidak ada transaksi pada periode ini!', 'warning'); return; }

  const wb = XLSX.utils.book_new();

  // ---- SHEET 1: Detail Transaksi ----
  const detailRows = [];
  transaksi.forEach(t => {
    t.items.forEach(item => {
      detailRows.push({
        'No. Transaksi': t.id,
        'Tanggal': formatTanggalPendek(t.createdAt),
        'Waktu': formatWaktu(t.createdAt),
        'Nama Produk': item.nama,
        'Kategori': item.kategori || '-',
        'Qty': item.qty,
        'Satuan': item.satuan || 'pcs',
        'Harga Satuan': item.harga,
        'Subtotal Item': item.subtotal,
        'Diskon (%)': t.diskonPersen,
        'Diskon (Rp)': t.diskon,
        'PPN (%)': t.pajakPersen,
        'PPN (Rp)': t.pajak,
        'Grand Total': t.grandTotal,
        'Uang Bayar': t.uangBayar,
        'Kembalian': t.kembalian,
      });
    });
  });

  const ws1 = XLSX.utils.json_to_sheet(detailRows);

  // Style header kolom
  const cols = Object.keys(detailRows[0] || {});
  ws1['!cols'] = cols.map(k => ({ wch: Math.max(k.length + 2, 14) }));

  XLSX.utils.book_append_sheet(wb, ws1, 'Detail Transaksi');

  // ---- SHEET 2: Ringkasan per Transaksi ----
  const ringkasanRows = transaksi.map(t => ({
    'No. Transaksi': t.id,
    'Tanggal': formatTanggalPendek(t.createdAt),
    'Waktu': formatWaktu(t.createdAt),
    'Jumlah Item': t.items.reduce((s, i) => s + i.qty, 0),
    'Subtotal': t.subtotal,
    'Diskon (Rp)': t.diskon,
    'PPN (Rp)': t.pajak,
    'Grand Total': t.grandTotal,
    'Uang Bayar': t.uangBayar,
    'Kembalian': t.kembalian,
  }));

  const ws2 = XLSX.utils.json_to_sheet(ringkasanRows);
  ws2['!cols'] = Object.keys(ringkasanRows[0] || {}).map(k => ({ wch: Math.max(k.length + 2, 14) }));
  XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan Transaksi');

  // ---- SHEET 3: Summary ----
  const totalPendapatan = transaksi.reduce((s, t) => s + t.grandTotal, 0);
  const totalDiskon = transaksi.reduce((s, t) => s + t.diskon, 0);
  const totalPajak = transaksi.reduce((s, t) => s + t.pajak, 0);
  const totalItem = transaksi.reduce((s, t) => s + t.items.reduce((ss, i) => ss + i.qty, 0), 0);
  const rataRata = transaksi.length > 0 ? Math.round(totalPendapatan / transaksi.length) : 0;

  const summaryData = [
    ['LAPORAN PENJUALAN - ' + settings.namaToko.toUpperCase()],
    ['Periode', judulPeriode],
    ['Dicetak', formatTanggal(new Date().toISOString()) + ' ' + formatWaktu(new Date().toISOString())],
    [],
    ['RINGKASAN'],
    ['Total Transaksi', transaksi.length],
    ['Total Item Terjual', totalItem],
    ['Total Pendapatan', totalPendapatan],
    ['Total Diskon Diberikan', totalDiskon],
    ['Total PPN Dipungut', totalPajak],
    ['Rata-rata per Transaksi', rataRata],
  ];

  const ws3 = XLSX.utils.aoa_to_sheet(summaryData);
  ws3['!cols'] = [{ wch: 28 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, ws3, 'Summary');

  // ---- SHEET 4: Produk Terlaris ----
  const produkMap = {};
  transaksi.forEach(t => {
    t.items.forEach(item => {
      if (!produkMap[item.nama]) produkMap[item.nama] = { nama: item.nama, kategori: item.kategori || '-', qty: 0, pendapatan: 0 };
      produkMap[item.nama].qty += item.qty;
      produkMap[item.nama].pendapatan += item.subtotal;
    });
  });

  const produkRows = Object.values(produkMap)
    .sort((a, b) => b.qty - a.qty)
    .map((p, i) => ({
      'Peringkat': i + 1,
      'Nama Produk': p.nama,
      'Kategori': p.kategori,
      'Total Qty': p.qty,
      'Total Pendapatan': p.pendapatan,
    }));

  const ws4 = XLSX.utils.json_to_sheet(produkRows);
  ws4['!cols'] = [{ wch: 10 }, { wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws4, 'Produk Terlaris');

  // ---- DOWNLOAD ----
  const filename = `Laporan_${settings.namaToko.replace(/\s/g, '_')}_${judulPeriode.replace(/\s/g, '_')}.xlsx`;
  XLSX.writeFile(wb, filename);
  showToast(`📊 File "${filename}" berhasil diexport!`, 'success', 3000);
}
