// =============================================
// EXPORT - Unduh laporan Excel dari Firestore
// =============================================

async function exportExcel(periode = 'semua') {
  const statusEl = document.getElementById('export-status');
  if (statusEl) { statusEl.style.display = 'block'; statusEl.textContent = '⏳ Mengambil data dari cloud...'; }

  try {
    const transaksi = await getTransaksiByPeriode(periode);
    const settings  = await getSettings();

    if (transaksi.length === 0) {
      showToast('Tidak ada transaksi pada periode ini!', 'warning');
      if (statusEl) statusEl.style.display = 'none';
      return;
    }

    const judulMap = { hari: 'Hari_Ini', minggu: '7_Hari_Terakhir', bulan: 'Bulan_Ini', semua: 'Semua_Data' };
    const judulPeriode = judulMap[periode] || 'Semua_Data';

    if (statusEl) statusEl.textContent = '⏳ Membuat file Excel...';

    const wb = XLSX.utils.book_new();

    // ---- SHEET 1: Detail per Item ----
    const detailRows = [];
    transaksi.forEach(t => {
      (t.items || []).forEach(item => {
        detailRows.push({
          'No. Transaksi' : t.noTransaksi || t.id,
          'Tanggal'       : formatTanggalPendek(t.createdAt),
          'Waktu'         : formatWaktu(t.createdAt),
          'Nama Produk'   : item.nama,
          'Kategori'      : item.kategori || '-',
          'Qty'           : item.qty,
          'Satuan'        : item.satuan   || 'pcs',
          'Harga Satuan'  : item.harga,
          'Subtotal Item' : item.subtotal,
          'Diskon (%)'    : t.diskonPersen,
          'Diskon (Rp)'   : t.diskon,
          'PPN (%)'       : t.pajakPersen,
          'PPN (Rp)'      : t.pajak,
          'Grand Total'   : t.grandTotal,
          'Uang Bayar'    : t.uangBayar,
          'Kembalian'     : t.kembalian,
        });
      });
    });
    const ws1 = XLSX.utils.json_to_sheet(detailRows);
    ws1['!cols'] = Object.keys(detailRows[0] || {}).map(k => ({ wch: Math.max(k.length + 2, 14) }));
    XLSX.utils.book_append_sheet(wb, ws1, 'Detail Transaksi');

    // ---- SHEET 2: Ringkasan per Transaksi ----
    const ringkasanRows = transaksi.map(t => ({
      'No. Transaksi' : t.noTransaksi || t.id,
      'Tanggal'       : formatTanggalPendek(t.createdAt),
      'Waktu'         : formatWaktu(t.createdAt),
      'Jumlah Item'   : (t.items||[]).reduce((s,i) => s+i.qty, 0),
      'Subtotal'      : t.subtotal,
      'Diskon (Rp)'   : t.diskon,
      'PPN (Rp)'      : t.pajak,
      'Grand Total'   : t.grandTotal,
      'Uang Bayar'    : t.uangBayar,
      'Kembalian'     : t.kembalian,
    }));
    const ws2 = XLSX.utils.json_to_sheet(ringkasanRows);
    ws2['!cols'] = Object.keys(ringkasanRows[0] || {}).map(k => ({ wch: Math.max(k.length + 2, 14) }));
    XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan Transaksi');

    // ---- SHEET 3: Summary ----
    const totalPendapatan = transaksi.reduce((s,t) => s + (t.grandTotal||0), 0);
    const totalDiskon     = transaksi.reduce((s,t) => s + (t.diskon||0), 0);
    const totalPajak      = transaksi.reduce((s,t) => s + (t.pajak||0), 0);
    const totalItem       = transaksi.reduce((s,t) => s + (t.items||[]).reduce((ss,i) => ss+i.qty, 0), 0);
    const rataRata        = transaksi.length > 0 ? Math.round(totalPendapatan / transaksi.length) : 0;

    const summaryData = [
      ['LAPORAN PENJUALAN - ' + settings.namaToko.toUpperCase()],
      ['Periode', judulPeriode.replace(/_/g,' ')],
      ['Dicetak', formatTanggal(new Date().toISOString()) + ' ' + formatWaktu(new Date().toISOString())],
      ['Sumber', 'Firebase Firestore ☁️'],
      [],
      ['RINGKASAN'],
      ['Total Transaksi',          transaksi.length],
      ['Total Item Terjual',       totalItem],
      ['Total Pendapatan (Rp)',    totalPendapatan],
      ['Total Diskon Diberikan',   totalDiskon],
      ['Total PPN Dipungut',       totalPajak],
      ['Rata-rata per Transaksi',  rataRata],
    ];
    const ws3 = XLSX.utils.aoa_to_sheet(summaryData);
    ws3['!cols'] = [{ wch: 28 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, ws3, 'Summary');

    // ---- SHEET 4: Produk Terlaris ----
    const produkMap = {};
    transaksi.forEach(t => {
      (t.items||[]).forEach(item => {
        if (!produkMap[item.nama]) produkMap[item.nama] = { nama: item.nama, kategori: item.kategori||'-', qty: 0, pendapatan: 0 };
        produkMap[item.nama].qty        += item.qty;
        produkMap[item.nama].pendapatan += item.subtotal;
      });
    });
    const produkRows = Object.values(produkMap)
      .sort((a,b) => b.qty - a.qty)
      .map((p,i) => ({
        'Peringkat'        : i + 1,
        'Nama Produk'      : p.nama,
        'Kategori'         : p.kategori,
        'Total Qty'        : p.qty,
        'Total Pendapatan' : p.pendapatan,
      }));
    if (produkRows.length > 0) {
      const ws4 = XLSX.utils.json_to_sheet(produkRows);
      ws4['!cols'] = [{ wch:10 },{ wch:24 },{ wch:14 },{ wch:12 },{ wch:20 }];
      XLSX.utils.book_append_sheet(wb, ws4, 'Produk Terlaris');
    }

    // ---- DOWNLOAD ----
    const filename = `Laporan_${settings.namaToko.replace(/\s/g,'_')}_${judulPeriode}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(`📊 "${filename}" berhasil diunduh!`, 'success', 3500);
    if (statusEl) { statusEl.textContent = `✅ File "${filename}" berhasil diunduh!`; setTimeout(() => { statusEl.style.display='none'; }, 4000); }

  } catch(e) {
    console.error('exportExcel error:', e);
    showToast('Gagal export: ' + e.message, 'error');
    if (statusEl) { statusEl.textContent = '❌ Gagal: ' + e.message; }
  }
}
