# 🛒 Kasir App

Aplikasi kasir web modern untuk **Ghaisan** — berjalan 100% di browser, tanpa server, tanpa instalasi.

🌐 **Live App:** https://thandershedow-wq.github.io/kasir-app

---

## ✨ Fitur

- 🧮 **Kalkulasi otomatis**: subtotal, diskon %, PPN, kembalian
- 📦 **Manajemen produk**: tambah, edit, hapus, cari, filter kategori
- 🧾 **Struk digital**: cetak langsung dari browser
- 📊 **Export Excel**: laporan harian/mingguan/bulanan ke `.xlsx` (4 sheet)
- 💾 **Backup/Restore**: export & import data JSON
- 📱 **Responsive**: bisa dipakai di tablet/HP kasir

## 🚀 Cara Pakai

1. Buka https://thandershedow-wq.github.io/kasir-app
2. Klik produk → masuk keranjang
3. Isi uang bayar → klik **BAYAR**
4. Lihat riwayat di menu **Riwayat** → klik **Export Excel**

## 🧮 Rumus Kalkulasi

```
Subtotal     = Σ (harga × qty)
Diskon       = subtotal × (diskon% / 100)
Setelah Diskon = subtotal - diskon
PPN          = setelah_diskon × (pajak% / 100)
Grand Total  = setelah_diskon + PPN
Kembalian    = uang_bayar - grand_total
```

## 📁 Struktur

```
kasir-app/
├── index.html      # Halaman kasir utama
├── products.html   # Manajemen produk
├── history.html    # Riwayat + export Excel
├── settings.html   # Pengaturan toko
├── css/style.css   # Styling
└── js/
    ├── storage.js  # localStorage
    ├── utils.js    # Format Rupiah, tanggal
    ├── cart.js     # Keranjang & kalkulasi
    ├── products.js # CRUD produk
    ├── history.js  # Riwayat transaksi
    └── export.js   # Export Excel (SheetJS)
```

## 🛠️ Tech Stack

- HTML5 + CSS3 + Vanilla JavaScript
- [SheetJS](https://sheetjs.com/) untuk export Excel
- GitHub Pages untuk hosting gratis

---

Made with ❤️ for Ghaisan
