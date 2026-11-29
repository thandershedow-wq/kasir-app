// =============================================
// STORAGE - localStorage handler
// =============================================

const DB = {
  get(key, def = null) {
    try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; }
  },
  set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  },
  PRODUK: 'kasir_produk',
  TRANSAKSI: 'kasir_transaksi',
  SETTINGS: 'kasir_settings',
};

// Default settings
function getSettings() {
  return DB.get(DB.SETTINGS, {
    namaToko: 'Kasir Ghaisan',
    alamat: 'Jl. Contoh No. 1',
    telepon: '',
    pajak: 11,
    diskon: 0,
    matauang: 'Rp',
  });
}

// Default produk sample
function initDefaultProduk() {
  const existing = DB.get(DB.PRODUK, null);
  if (existing) return;
  const defaults = [
    { id: uid(), nama: 'Es Teh Manis', harga: 5000, stok: 50, kategori: 'Minuman', satuan: 'cup', emoji: '🧋' },
    { id: uid(), nama: 'Nasi Goreng', harga: 15000, stok: 20, kategori: 'Makanan', satuan: 'porsi', emoji: '🍛' },
    { id: uid(), nama: 'Mie Ayam', harga: 12000, stok: 15, kategori: 'Makanan', satuan: 'porsi', emoji: '🍜' },
    { id: uid(), nama: 'Air Mineral', harga: 3000, stok: 100, kategori: 'Minuman', satuan: 'botol', emoji: '💧' },
    { id: uid(), nama: 'Roti Bakar', harga: 8000, stok: 25, kategori: 'Snack', satuan: 'pcs', emoji: '🍞' },
    { id: uid(), nama: 'Kopi Hitam', harga: 7000, stok: 40, kategori: 'Minuman', satuan: 'cup', emoji: '☕' },
    { id: uid(), nama: 'Pisang Goreng', harga: 6000, stok: 30, kategori: 'Snack', satuan: 'pcs', emoji: '🍌' },
    { id: uid(), nama: 'Jus Jeruk', harga: 10000, stok: 20, kategori: 'Minuman', satuan: 'cup', emoji: '🍊' },
    { id: uid(), nama: 'Ayam Goreng', harga: 18000, stok: 10, kategori: 'Makanan', satuan: 'potong', emoji: '🍗' },
    { id: uid(), nama: 'Kerupuk', harga: 2000, stok: 200, kategori: 'Snack', satuan: 'bungkus', emoji: '🥨' },
  ];
  DB.set(DB.PRODUK, defaults);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
