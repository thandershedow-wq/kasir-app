// =============================================
// PRODUCTS - CRUD Manajemen Produk
// =============================================

let produkSearchQuery = '';
let produkKategoriFilter = 'Semua';
let editingProdukId = null;

function getAllProduk() { return DB.get(DB.PRODUK, []); }

function getKategori() {
  const all = getAllProduk();
  return ['Semua', ...new Set(all.map(p => p.kategori).filter(Boolean))];
}

function renderProdukGrid() {
  const grid = document.getElementById('produk-grid');
  if (!grid) return;

  let produk = getAllProduk();

  // Filter kategori
  if (produkKategoriFilter !== 'Semua') {
    produk = produk.filter(p => p.kategori === produkKategoriFilter);
  }

  // Filter search
  if (produkSearchQuery) {
    const q = produkSearchQuery.toLowerCase();
    produk = produk.filter(p => p.nama.toLowerCase().includes(q) || (p.kategori||'').toLowerCase().includes(q));
  }

  // Render kategori filter
  const katEl = document.getElementById('kategori-filter');
  if (katEl) {
    katEl.innerHTML = getKategori().map(k => `
      <button class="kategori-btn ${k === produkKategoriFilter ? 'active' : ''}"
        onclick="setKategoriFilter('${k}')">${k}</button>
    `).join('');
  }

  if (produk.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:2rem">
      <div style="font-size:2rem">📦</div>
      <div>Tidak ada produk ditemukan</div>
    </div>`;
    return;
  }

  grid.innerHTML = produk.map(p => {
    const isOut = p.stok <= 0;
    const isLow = p.stok > 0 && p.stok <= 5;
    const badgeClass = isOut ? 'empty' : isLow ? 'low' : '';
    const badgeText = isOut ? 'Habis' : isLow ? `Sisa ${p.stok}` : p.stok;
    return `
      <div class="produk-card ${isOut ? 'out-of-stock' : ''}"
        onclick="${isOut ? '' : `addToCart(${JSON.stringify(p).replace(/"/g, '&quot;')})`}">
        <span class="stok-badge ${badgeClass}">${badgeText}</span>
        <span class="emoji">${p.emoji || getEmoji(p.kategori)}</span>
        <div class="nama">${p.nama}</div>
        <div class="harga">${formatRupiah(p.harga)}</div>
        <div class="stok">${p.satuan || 'pcs'}</div>
      </div>
    `;
  }).join('');
}

function setKategoriFilter(kat) {
  produkKategoriFilter = kat;
  renderProdukGrid();
}

// ---- Halaman Manajemen Produk ----
function renderTabelProduk() {
  const tbody = document.getElementById('produk-tbody');
  if (!tbody) return;

  let produk = getAllProduk();
  const q = document.getElementById('search-produk')?.value.toLowerCase() || '';
  if (q) produk = produk.filter(p => p.nama.toLowerCase().includes(q) || (p.kategori||'').toLowerCase().includes(q));

  tbody.innerHTML = produk.map(p => `
    <tr>
      <td>${p.emoji || getEmoji(p.kategori)} ${p.nama}</td>
      <td>${p.kategori || '-'}</td>
      <td>${formatRupiah(p.harga)}</td>
      <td>
        <span class="badge ${p.stok <= 0 ? 'badge-danger' : p.stok <= 5 ? 'badge-warning' : 'badge-success'}">
          ${p.stok} ${p.satuan || 'pcs'}
        </span>
      </td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="editProduk('${p.id}')">✏️ Edit</button>
        <button class="btn btn-danger btn-sm" onclick="hapusProduk('${p.id}')">🗑</button>
      </td>
    </tr>
  `).join('');
}

function openFormProduk(id = null) {
  editingProdukId = id;
  const modal = document.getElementById('modal-produk');
  if (!modal) return;

  if (id) {
    const p = getAllProduk().find(p => p.id === id);
    if (!p) return;
    document.getElementById('f-nama').value = p.nama;
    document.getElementById('f-harga').value = p.harga;
    document.getElementById('f-stok').value = p.stok;
    document.getElementById('f-kategori').value = p.kategori || '';
    document.getElementById('f-satuan').value = p.satuan || 'pcs';
    document.getElementById('f-emoji').value = p.emoji || '';
    document.getElementById('modal-produk-title').textContent = '✏️ Edit Produk';
  } else {
    document.getElementById('form-produk').reset();
    document.getElementById('modal-produk-title').textContent = '➕ Tambah Produk';
  }

  modal.style.display = 'flex';
}

function closeProdukModal() {
  const modal = document.getElementById('modal-produk');
  if (modal) modal.style.display = 'none';
  editingProdukId = null;
}

function editProduk(id) { openFormProduk(id); }

function saveProduk() {
  const nama = document.getElementById('f-nama').value.trim();
  const harga = parseInt(document.getElementById('f-harga').value) || 0;
  const stok = parseInt(document.getElementById('f-stok').value) || 0;
  const kategori = document.getElementById('f-kategori').value.trim() || 'Lainnya';
  const satuan = document.getElementById('f-satuan').value.trim() || 'pcs';
  const emoji = document.getElementById('f-emoji').value.trim() || getEmoji(kategori);

  if (!nama) { showToast('Nama produk wajib diisi!', 'error'); return; }
  if (harga <= 0) { showToast('Harga harus lebih dari 0!', 'error'); return; }

  let produk = getAllProduk();

  if (editingProdukId) {
    produk = produk.map(p => p.id === editingProdukId ? { ...p, nama, harga, stok, kategori, satuan, emoji } : p);
    showToast('Produk berhasil diupdate!', 'success');
  } else {
    produk.push({ id: uid(), nama, harga, stok, kategori, satuan, emoji, createdAt: new Date().toISOString() });
    showToast('Produk berhasil ditambahkan!', 'success');
  }

  DB.set(DB.PRODUK, produk);
  closeProdukModal();
  renderTabelProduk();
}

function hapusProduk(id) {
  const p = getAllProduk().find(p => p.id === id);
  if (!p) return;
  confirm2(`Hapus produk "${p.nama}"?`, () => {
    DB.set(DB.PRODUK, getAllProduk().filter(x => x.id !== id));
    renderTabelProduk();
    showToast('Produk dihapus', 'info');
  });
}
