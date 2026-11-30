// =============================================
// PRODUCTS - CRUD async (Firebase Firestore)
// =============================================

let produkSearchQuery    = '';
let produkKategoriFilter = 'Semua';
let editingProdukId      = null;
let _allProduk           = [];   // cache lokal untuk render cepat
let _unsubProduk         = null; // unsubscribe real-time listener

// ---- Real-time listener (halaman kasir utama) ----
function startProdukListener() {
  if (_unsubProduk) _unsubProduk(); // stop listener lama
  _unsubProduk = watchProduk(produk => {
    _allProduk = produk;
    renderProdukGrid();
  });
}

// ---- Ambil semua produk (sekali, untuk halaman manajemen) ----
async function loadAllProduk() {
  _allProduk = await getAllProduk();
  renderTabelProduk();
}

// ---- Helper: ambil kategori unik ----
function getKategori() {
  return ['Semua', ...new Set(_allProduk.map(p => p.kategori).filter(Boolean))];
}

// ---- Render grid kasir ----
function renderProdukGrid() {
  const grid  = document.getElementById('produk-grid');
  const katEl = document.getElementById('kategori-filter');
  if (!grid) return;

  let list = [..._allProduk];
  if (produkKategoriFilter !== 'Semua') list = list.filter(p => p.kategori === produkKategoriFilter);
  if (produkSearchQuery) {
    const q = produkSearchQuery.toLowerCase();
    list = list.filter(p => p.nama.toLowerCase().includes(q) || (p.kategori||'').toLowerCase().includes(q));
  }

  if (katEl) {
    katEl.innerHTML = getKategori().map(k =>
      `<button class="kategori-btn ${k === produkKategoriFilter ? 'active' : ''}"
        onclick="setKategoriFilter('${k}')">${k}</button>`
    ).join('');
  }

  if (list.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:2rem">
      <div style="font-size:2rem">📦</div><div>Tidak ada produk ditemukan</div></div>`;
    return;
  }

  grid.innerHTML = list.map(p => {
    const isOut  = p.stok <= 0;
    const isLow  = p.stok > 0 && p.stok <= 5;
    const badge  = isOut ? 'empty' : isLow ? 'low' : '';
    const label  = isOut ? 'Habis' : isLow ? `Sisa ${p.stok}` : p.stok;
    return `
      <div class="produk-card ${isOut ? 'out-of-stock' : ''}"
        onclick="${isOut ? '' : `addToCart(${JSON.stringify(p).replace(/"/g,'&quot;')})`}">
        <span class="stok-badge ${badge}">${label}</span>
        <span class="emoji">${p.emoji || getEmoji(p.kategori)}</span>
        <div class="nama">${p.nama}</div>
        <div class="harga">${formatRupiah(p.harga)}</div>
        <div class="stok">${p.satuan || 'pcs'}</div>
      </div>`;
  }).join('');
}

function setKategoriFilter(kat) {
  produkKategoriFilter = kat;
  renderProdukGrid();
}

// ---- Render tabel manajemen produk ----
function renderTabelProduk() {
  const tbody    = document.getElementById('produk-tbody');
  const countEl  = document.getElementById('produk-count');
  if (!tbody) return;

  let list = [..._allProduk];
  const q = document.getElementById('search-produk')?.value.toLowerCase() || '';
  if (q) list = list.filter(p => p.nama.toLowerCase().includes(q) || (p.kategori||'').toLowerCase().includes(q));

  if (countEl) countEl.textContent = `${_allProduk.length} produk total`;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-muted)">Tidak ada produk</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(p => `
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
        <button class="btn btn-secondary btn-sm" onclick="openFormProduk('${p.id}')">✏️ Edit</button>
        <button class="btn btn-danger btn-sm" onclick="hapusProduk('${p.id}', '${p.nama}')">🗑</button>
      </td>
    </tr>
  `).join('');
}

// ---- CRUD Modal ----
function openFormProduk(id = null) {
  editingProdukId = id;
  const modal = document.getElementById('modal-produk');
  if (!modal) return;

  if (id) {
    const p = _allProduk.find(x => x.id === id);
    if (!p) return;
    document.getElementById('f-nama').value     = p.nama;
    document.getElementById('f-harga').value    = p.harga;
    document.getElementById('f-stok').value     = p.stok;
    document.getElementById('f-kategori').value = p.kategori || '';
    document.getElementById('f-satuan').value   = p.satuan   || 'pcs';
    document.getElementById('f-emoji').value    = p.emoji    || '';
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

async function saveProduk() {
  const nama     = document.getElementById('f-nama').value.trim();
  const harga    = parseInt(document.getElementById('f-harga').value) || 0;
  const stok     = parseInt(document.getElementById('f-stok').value)  || 0;
  const kategori = document.getElementById('f-kategori').value.trim() || 'Lainnya';
  const satuan   = document.getElementById('f-satuan').value.trim()   || 'pcs';
  const emoji    = document.getElementById('f-emoji').value.trim()    || getEmoji(kategori);

  if (!nama)     { showToast('Nama produk wajib diisi!', 'error');  return; }
  if (harga <= 0){ showToast('Harga harus lebih dari 0!', 'error'); return; }

  const btn = document.querySelector('#form-produk button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Menyimpan...'; }

  try {
    if (editingProdukId) {
      await updateProduk(editingProdukId, { nama, harga, stok, kategori, satuan, emoji });
      showToast('Produk berhasil diupdate! ☁️', 'success');
    } else {
      await addProduk({ nama, harga, stok, kategori, satuan, emoji });
      showToast('Produk berhasil ditambahkan! ☁️', 'success');
    }
    closeProdukModal();
    await loadAllProduk();
  } catch (e) {
    showToast('Gagal: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Simpan'; }
  }
}

async function hapusProduk(id, nama) {
  confirm2(`Hapus produk "${nama}"?`, async () => {
    try {
      await deleteProduk(id);
      showToast('Produk dihapus ☁️', 'info');
      await loadAllProduk();
    } catch (e) {
      showToast('Gagal hapus: ' + e.message, 'error');
    }
  });
}
