// =============================================
// CART - Keranjang belanja & kalkulasi aritmatika
// Versi Firebase - async/await
// =============================================

let cart = [];

// ---- KALKULASI ARITMATIKA UTAMA ----
function hitungTransaksi(items, diskonPersen, pajakPersen, uangBayar) {
  const detailItems = items.map(item => ({
    ...item,
    subtotal: item.harga * item.qty          // harga × qty
  }));
  const subtotal      = detailItems.reduce((s, i) => s + i.subtotal, 0);  // Σ subtotal
  const diskonNominal = Math.round(subtotal * (diskonPersen / 100));       // subtotal × diskon%
  const setelahDiskon = subtotal - diskonNominal;                          // subtotal − diskon
  const pajakNominal  = Math.round(setelahDiskon * (pajakPersen / 100));  // setelahDiskon × pajak%
  const grandTotal    = setelahDiskon + pajakNominal;                      // setelahDiskon + pajak
  const kembalian     = uangBayar - grandTotal;                            // bayar − total

  return { detailItems, subtotal, diskonPersen, diskonNominal,
           setelahDiskon, pajakPersen, pajakNominal, grandTotal,
           uangBayar, kembalian };
}

// ---- CART OPERATIONS ----
function addToCart(produk) {
  if (produk.stok <= 0) { showToast('Stok habis!', 'error'); return; }
  const existing = cart.find(i => i.id === produk.id);
  if (existing) {
    if (existing.qty >= produk.stok) { showToast('Stok tidak mencukupi!', 'warning'); return; }
    existing.qty++;
  } else {
    cart.push({ ...produk, qty: 1 });
  }
  renderCart();
  showToast(`${produk.nama} ditambahkan`, 'success', 1200);
}

function updateQty(id, delta) {
  const idx = cart.findIndex(i => i.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  renderCart();
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  renderCart();
}

function clearCart() {
  cart = [];
  renderCart();
}

// ---- RENDER ----
function renderCart() {
  const itemsEl  = document.getElementById('cart-items');
  const emptyEl  = document.getElementById('cart-empty');
  const countEl  = document.getElementById('cart-count');
  if (!itemsEl) return;

  if (countEl) countEl.textContent = cart.reduce((s, i) => s + i.qty, 0);

  if (cart.length === 0) {
    itemsEl.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'flex';
    updateRingkasan();
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';

  itemsEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      <span class="item-emoji">${item.emoji || getEmoji(item.kategori)}</span>
      <div class="item-info">
        <div class="item-nama">${item.nama}</div>
        <div class="item-harga">${formatRupiah(item.harga)} / ${item.satuan || 'pcs'}</div>
      </div>
      <div class="qty-control">
        <button class="qty-btn minus" onclick="updateQty('${item.id}', -1)">−</button>
        <span class="qty-num">${item.qty}</span>
        <button class="qty-btn" onclick="updateQty('${item.id}', 1)">+</button>
      </div>
      <div class="item-subtotal">${formatRupiah(item.harga * item.qty)}</div>
    </div>
  `).join('');

  updateRingkasan();
}

function updateRingkasan() {
  const diskonPersen = parseFloat(document.getElementById('input-diskon')?.value || 0);
  const pajakPersen  = parseFloat(document.getElementById('input-pajak')?.value  || 11);
  const uangBayar    = parseRupiah(document.getElementById('input-bayar')?.value  || '0');

  const h = hitungTransaksi(cart, diskonPersen, pajakPersen, uangBayar);

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('r-subtotal', formatRupiah(h.subtotal));
  set('r-diskon',   `- ${formatRupiah(h.diskonNominal)}`);
  set('r-pajak',    `+ ${formatRupiah(h.pajakNominal)}`);
  set('r-total',    formatRupiah(h.grandTotal));

  const kemEl  = document.getElementById('r-kembalian-box');
  const kemVal = document.getElementById('r-kembalian');
  if (kemVal) kemVal.textContent = formatRupiah(Math.abs(h.kembalian));
  if (kemEl) {
    kemEl.className = 'kembalian-box' + (h.kembalian < 0 ? ' kurang' : '');
    kemEl.querySelector('.kem-label').textContent = h.kembalian < 0 ? '⚠️ Kurang' : '💵 Kembalian';
  }

  const btn = document.getElementById('btn-bayar');
  if (btn) btn.disabled = !(cart.length > 0 && uangBayar >= h.grandTotal);
}

function onBayarInput(el) {
  const raw = parseRupiah(el.value);
  el.value = raw > 0 ? 'Rp ' + raw.toLocaleString('id-ID') : '';
  updateRingkasan();
}

// ---- PROSES BAYAR (async - simpan ke Firestore) ----
async function prosesBayar() {
  if (cart.length === 0) return;

  const btn = document.getElementById('btn-bayar');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Memproses...'; }

  try {
    const diskonPersen = parseFloat(document.getElementById('input-diskon')?.value || 0);
    const pajakPersen  = parseFloat(document.getElementById('input-pajak')?.value  || 11);
    const uangBayar    = parseRupiah(document.getElementById('input-bayar')?.value  || '0');
    const settings     = await getSettings();

    const h = hitungTransaksi(cart, diskonPersen, pajakPersen, uangBayar);
    if (h.kembalian < 0) { showToast('Uang bayar kurang!', 'error'); return; }

    // Kurangi stok di Firestore (parallel)
    await Promise.all(
      h.detailItems.map(item => updateStok(item.id, -item.qty))
    );

    // Simpan transaksi ke Firestore
    const noTrx = noTransaksi();
    await addTransaksi({
      noTransaksi: noTrx,
      items:        h.detailItems,
      subtotal:     h.subtotal,
      diskonPersen: h.diskonPersen,
      diskon:       h.diskonNominal,
      pajakPersen:  h.pajakPersen,
      pajak:        h.pajakNominal,
      grandTotal:   h.grandTotal,
      uangBayar:    h.uangBayar,
      kembalian:    h.kembalian,
    });

    // Tampilkan struk
    tampilStruk({
      id: noTrx, createdAt: new Date().toISOString(),
      items: h.detailItems,
      subtotal: h.subtotal, diskonPersen: h.diskonPersen, diskon: h.diskonNominal,
      pajakPersen: h.pajakPersen, pajak: h.pajakNominal,
      grandTotal: h.grandTotal, uangBayar: h.uangBayar, kembalian: h.kembalian
    }, settings);

    // Reset
    clearCart();
    if (document.getElementById('input-bayar'))  document.getElementById('input-bayar').value  = '';
    if (document.getElementById('input-diskon')) document.getElementById('input-diskon').value = settings.diskon || 0;

    showToast('Transaksi berhasil disimpan ke cloud! ☁️', 'success', 3000);

  } catch (e) {
    console.error('prosesBayar error:', e);
    showToast('Gagal menyimpan transaksi: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💳 BAYAR'; }
  }
}

// ---- STRUK ----
function tampilStruk(t, settings) {
  const overlay = document.getElementById('modal-struk');
  if (!overlay) return;

  const itemsHtml = t.items.map(i =>
    `<tr>
      <td>${i.nama}</td>
      <td style="text-align:center">${i.qty} ${i.satuan||'pcs'}</td>
      <td style="text-align:right">${formatRupiah(i.harga)}</td>
      <td style="text-align:right">${formatRupiah(i.subtotal)}</td>
    </tr>`
  ).join('');

  document.getElementById('struk-content').innerHTML = `
    <div class="struk-box" id="struk-print">
      <div style="text-align:center;margin-bottom:1rem">
        <div style="font-size:1.5rem">🏪</div>
        <h2 style="font-size:1.1rem;font-weight:700">${settings.namaToko}</h2>
        <div style="font-size:0.8rem;color:#64748b">${settings.alamat}</div>
        ${settings.telepon ? `<div style="font-size:0.8rem;color:#64748b">${settings.telepon}</div>` : ''}
      </div>
      <div style="font-size:0.8rem;color:#64748b;margin-bottom:0.5rem">
        <div>No: ${t.id}</div>
        <div>${formatTanggal(t.createdAt)} ${formatWaktu(t.createdAt)}</div>
      </div>
      <hr style="border:1px dashed #e2e8f0;margin:0.75rem 0">
      <table style="width:100%;font-size:0.82rem;border-collapse:collapse">
        <thead><tr style="background:#f0fdf4">
          <th style="padding:4px 2px;text-align:left">Item</th>
          <th style="padding:4px 2px;text-align:center">Qty</th>
          <th style="padding:4px 2px;text-align:right">Harga</th>
          <th style="padding:4px 2px;text-align:right">Total</th>
        </tr></thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <hr style="border:1px dashed #e2e8f0;margin:0.75rem 0">
      <div style="font-size:0.85rem">
        <div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${formatRupiah(t.subtotal)}</span></div>
        <div style="display:flex;justify-content:space-between"><span>Diskon (${t.diskonPersen}%)</span><span>- ${formatRupiah(t.diskon)}</span></div>
        <div style="display:flex;justify-content:space-between"><span>PPN (${t.pajakPersen}%)</span><span>+ ${formatRupiah(t.pajak)}</span></div>
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1rem;margin-top:4px;color:#0d9488"><span>TOTAL</span><span>${formatRupiah(t.grandTotal)}</span></div>
        <div style="display:flex;justify-content:space-between;margin-top:4px"><span>Bayar</span><span>${formatRupiah(t.uangBayar)}</span></div>
        <div style="display:flex;justify-content:space-between;font-weight:600;color:#22c55e"><span>Kembalian</span><span>${formatRupiah(t.kembalian)}</span></div>
      </div>
      <hr style="border:1px dashed #e2e8f0;margin:0.75rem 0">
      <div style="text-align:center;font-size:0.78rem;color:#64748b">Terima kasih telah berbelanja! 🙏<br><small>☁️ Tersimpan di Firebase</small></div>
    </div>
  `;
  overlay.style.display = 'flex';
}

function tutupStruk() {
  const overlay = document.getElementById('modal-struk');
  if (overlay) overlay.style.display = 'none';
}

function cetakStruk() {
  const printArea = document.getElementById('struk-print');
  if (!printArea) return;
  const w = window.open('', '_blank', 'width=400,height=600');
  w.document.write(`<html><head><title>Struk</title><style>
    body{font-family:monospace;padding:1rem;font-size:13px}
    table{width:100%;border-collapse:collapse}th,td{padding:4px 2px}hr{border:1px dashed #ccc}
  </style></head><body>${printArea.innerHTML}</body></html>`);
  w.document.close(); w.print();
}
