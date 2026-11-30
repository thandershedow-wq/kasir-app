// =============================================
// FIREBASE DB - Firestore handler
// Menggantikan localStorage dengan Firestore
// =============================================

// Inisialisasi Firebase (dipanggil setelah SDK dimuat)
let _db = null;

function initFirebase() {
  try {
    firebase.initializeApp(firebaseConfig);
    _db = firebase.firestore();

    // Enable offline persistence (tetap jalan tanpa internet)
    _db.enablePersistence({ synchronizeTabs: true })
      .catch(err => {
        if (err.code === 'failed-precondition') {
          console.warn('Offline mode: hanya 1 tab yang didukung');
        } else if (err.code === 'unimplemented') {
          console.warn('Browser tidak mendukung offline mode');
        }
      });

    console.log('✅ Firebase Firestore terhubung!');
    return true;
  } catch (e) {
    console.error('❌ Firebase error:', e);
    return false;
  }
}

// ============================================================
// COLLECTIONS
// ============================================================
const COL = {
  PRODUK: 'produk',
  TRANSAKSI: 'transaksi',
  SETTINGS: 'settings',
};

// ============================================================
// SETTINGS
// ============================================================
async function getSettings() {
  try {
    const doc = await _db.collection(COL.SETTINGS).doc('toko').get();
    if (doc.exists) return doc.data();
  } catch (e) { console.warn('getSettings offline, pakai default'); }

  // Default
  return {
    namaToko: 'Kasir Ghaisan',
    alamat: 'Jl. Contoh No. 1',
    telepon: '',
    pajak: 11,
    diskon: 0,
  };
}

async function saveSettings(data) {
  await _db.collection(COL.SETTINGS).doc('toko').set(data, { merge: true });
}

// ============================================================
// PRODUK - CRUD
// ============================================================
async function getAllProduk() {
  try {
    const snap = await _db.collection(COL.PRODUK).orderBy('nama').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.warn('getAllProduk error:', e);
    return [];
  }
}

async function addProduk(data) {
  const ref = await _db.collection(COL.PRODUK).add({
    ...data,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  return ref.id;
}

async function updateProduk(id, data) {
  await _db.collection(COL.PRODUK).doc(id).update(data);
}

async function deleteProduk(id) {
  await _db.collection(COL.PRODUK).doc(id).delete();
}

async function updateStok(id, jumlah) {
  await _db.collection(COL.PRODUK).doc(id).update({
    stok: firebase.firestore.FieldValue.increment(jumlah)
  });
}

// Real-time listener untuk produk (update otomatis)
function watchProduk(callback) {
  return _db.collection(COL.PRODUK)
    .orderBy('nama')
    .onSnapshot(snap => {
      const produk = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(produk);
    }, err => console.warn('watchProduk error:', err));
}

// ============================================================
// TRANSAKSI
// ============================================================
async function addTransaksi(data) {
  const ref = await _db.collection(COL.TRANSAKSI).add({
    ...data,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  return ref.id;
}

async function getAllTransaksi(limitN = 200) {
  try {
    const snap = await _db.collection(COL.TRANSAKSI)
      .orderBy('createdAt', 'desc')
      .limit(limitN)
      .get();
    return snap.docs.map(d => ({
      id: d.id,
      ...d.data(),
      createdAt: d.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString()
    }));
  } catch (e) {
    console.warn('getAllTransaksi error:', e);
    return [];
  }
}

async function getTransaksiByPeriode(periode) {
  const now = new Date();
  let startDate;

  if (periode === 'hari') {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (periode === 'minggu') {
    startDate = new Date(now - 7 * 24 * 60 * 60 * 1000);
  } else if (periode === 'bulan') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    return getAllTransaksi();
  }

  try {
    const snap = await _db.collection(COL.TRANSAKSI)
      .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(startDate))
      .orderBy('createdAt', 'desc')
      .get();
    return snap.docs.map(d => ({
      id: d.id,
      ...d.data(),
      createdAt: d.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString()
    }));
  } catch (e) {
    console.warn('getTransaksiByPeriode error:', e);
    return [];
  }
}

async function hapusSemuaTransaksiDB() {
  const snap = await _db.collection(COL.TRANSAKSI).get();
  const batch = _db.batch();
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

// Real-time listener untuk transaksi hari ini
function watchTransaksiHariIni(callback) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return _db.collection(COL.TRANSAKSI)
    .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(start))
    .orderBy('createdAt', 'desc')
    .onSnapshot(snap => {
      const list = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        createdAt: d.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString()
      }));
      callback(list);
    }, err => console.warn('watchTransaksiHariIni error:', err));
}

// ============================================================
// INIT DEFAULT PRODUK (hanya jika firestore kosong)
// ============================================================
async function initDefaultProduk() {
  const snap = await _db.collection(COL.PRODUK).limit(1).get();
  if (!snap.empty) return; // Sudah ada data

  const defaults = [
    { nama: 'Es Teh Manis', harga: 5000, stok: 50, kategori: 'Minuman', satuan: 'cup', emoji: '🧋' },
    { nama: 'Nasi Goreng',  harga: 15000, stok: 20, kategori: 'Makanan', satuan: 'porsi', emoji: '🍛' },
    { nama: 'Mie Ayam',     harga: 12000, stok: 15, kategori: 'Makanan', satuan: 'porsi', emoji: '🍜' },
    { nama: 'Air Mineral',  harga: 3000,  stok: 100,kategori: 'Minuman', satuan: 'botol', emoji: '💧' },
    { nama: 'Roti Bakar',   harga: 8000,  stok: 25, kategori: 'Snack',   satuan: 'pcs',   emoji: '🍞' },
    { nama: 'Kopi Hitam',   harga: 7000,  stok: 40, kategori: 'Minuman', satuan: 'cup',   emoji: '☕' },
    { nama: 'Pisang Goreng',harga: 6000,  stok: 30, kategori: 'Snack',   satuan: 'pcs',   emoji: '🍌' },
    { nama: 'Jus Jeruk',    harga: 10000, stok: 20, kategori: 'Minuman', satuan: 'cup',   emoji: '🍊' },
    { nama: 'Ayam Goreng',  harga: 18000, stok: 10, kategori: 'Makanan', satuan: 'potong',emoji: '🍗' },
    { nama: 'Kerupuk',      harga: 2000,  stok: 200,kategori: 'Snack',   satuan: 'bungkus',emoji: '🥨' },
  ];

  const batch = _db.batch();
  defaults.forEach(p => {
    const ref = _db.collection(COL.PRODUK).doc();
    batch.set(ref, { ...p, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
  });
  await batch.commit();
  console.log('✅ Produk default ditambahkan ke Firestore');
}

// ============================================================
// BACKUP / RESTORE
// ============================================================
async function exportBackupJSON() {
  const [produk, transaksi, settings] = await Promise.all([
    getAllProduk(),
    getAllTransaksi(9999),
    getSettings()
  ]);
  return { produk, transaksi, settings, exportedAt: new Date().toISOString() };
}

async function importBackupJSON(data) {
  if (data.settings) await saveSettings(data.settings);

  if (data.produk?.length) {
    const batch = _db.batch();
    // Hapus semua produk lama
    const oldSnap = await _db.collection(COL.PRODUK).get();
    oldSnap.docs.forEach(d => batch.delete(d.ref));
    // Tambah produk baru
    data.produk.forEach(p => {
      const { id, ...rest } = p;
      const ref = _db.collection(COL.PRODUK).doc(id || undefined);
      batch.set(ref, rest);
    });
    await batch.commit();
  }

  if (data.transaksi?.length) {
    // Import transaksi dalam batch (max 500 per batch)
    for (let i = 0; i < data.transaksi.length; i += 400) {
      const batch = _db.batch();
      data.transaksi.slice(i, i + 400).forEach(t => {
        const { id, ...rest } = t;
        const ref = _db.collection(COL.TRANSAKSI).doc(id || undefined);
        batch.set(ref, {
          ...rest,
          createdAt: t.createdAt ? new Date(t.createdAt) : new Date()
        });
      });
      await batch.commit();
    }
  }
}

// Helper uid
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
