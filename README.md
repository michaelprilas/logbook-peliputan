# ArchivePeliputan

**Logbook peliputan & publikasi pimpinan — Biro Komunikasi Publik, Kementerian Perumahan dan Kawasan Permukiman (PKP)**

Portal web untuk mencari, memantau, dan merekap seluruh kegiatan peliputan pimpinan Kementerian PKP: siapa yang meliput, di mana, kapan, dan apakah sudah terbit berita serta videonya.

🌐 **Buka aplikasinya:** https://michaelprilas.github.io/logbook-peliputan/

---

## Fitur

### 🔍 Pencarian
- Cari kegiatan berdasarkan judul, topik, kota/provinsi, nama petugas, atau nomor kegiatan.
- Hasil diurutkan dari yang terbaru, ditampilkan dua kolom di desktop.
- Chip topik populer untuk pencarian sekali klik, dan shortcut <kbd>/</kbd> untuk langsung fokus ke kotak cari.
- Ringkasan cepat: agenda hari ini, liputan bulan ini, dan total kegiatan.

### 📊 Dashboard
- Kartu ringkasan: total kegiatan, rilis berita, dan publikasi video.
- **Kalender liputan** berbentuk heatmap — klik tanggal untuk melihat agenda hari itu.
- **Grafik aktivitas bulanan** — klik batang untuk membuka rekap bulan tersebut.
- **Peta sebaran liputan interaktif**: titik per kota (ukuran & warna sesuai jumlah liputan), popup kegiatan terbaru, lompat ke rekap per provinsi, filter *Semua / Bulan ini*, zoom dengan scroll atau cubit dua jari.

### 📋 Rekap
- Tabel seluruh kegiatan dengan filter bulan, status berita, status video, wilayah, dan petugas.
- Urutkan berdasarkan nomor, tanggal, nama kegiatan, lokasi, dan lainnya.
- Ekspor ke CSV.

### 📰 Berita
- Arsip rilis pers resmi pkp.go.id (2024–2026) dengan tata letak majalah: sorotan rilis terbaru + grid.
- Pencarian, topik populer, urutan terbaru/terpopuler/terlama, dan jumlah pembaca per rilis.
- Detail rilis dengan narasi lengkap yang mudah dibaca.

### 👥 Tim
- Daftar seluruh personel peliputan dengan jumlah penugasan dan bulan paling aktif.
- Klik nama untuk melihat semua kegiatan yang diliput orang tersebut.

### 📚 Majalah GRYA
- Daftar edisi Majalah GRYA (sampul, tahun, tombol *Baca online*) yang diambil dari [pkp.go.id/produk/majalah-grya](https://pkp.go.id/produk/majalah-grya).

### ➕ Lainnya
- Laporan Pimpinan dan Webbanner & Infografis *(dalam pengembangan)*.
- Pintasan ke Database Logbook, Database Berita (Google Sheet), dan folder Dokumentasi.

### Fitur umum
- **Salin format WhatsApp** satu klik untuk setiap kegiatan dan berita.
- Tampilan responsif: navigasi atas di desktop, tab bar bawah di HP/tablet.

---

## Sumber data

| Data | Sumber | Cara pembaruan |
| --- | --- | --- |
| Kegiatan peliputan | Google Sheet *Database Logbook* | Otomatis saat aplikasi dibuka (dan tiap 45 detik), atau tombol sinkron |
| Rilis berita 2026 | Google Sheet *Database Berita* | Otomatis saat aplikasi dibuka |
| Arsip rilis berita | `src/data/news.json` | `python3 scripts/sync_berita.py` |
| Majalah GRYA | pkp.go.id | `npm run sync:grya`, otomatis setiap `npm run deploy` |

> Data cadangan tersimpan di `src/data/*.json`, sehingga aplikasi tetap tampil meski Google Sheet sedang tidak bisa diakses.

---

## Menjalankan secara lokal

Butuh **Node.js 20+** dan **Python 3**.

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

### Perintah lain

| Perintah | Fungsi |
| --- | --- |
| `npm run sync` | Ambil data terbaru dari Google Sheet dan pkp.go.id ke `src/data/` |
| `npm run sync:grya` | Perbarui data Majalah GRYA saja |
| `npm run build` | Build produksi ke folder `dist/` |
| `npm run deploy` | Sinkron GRYA, build, lalu publikasikan ke GitHub Pages (branch `gh-pages`) |

---

## Struktur proyek

```
├── index.html
├── public/                    # favicon & logo
├── scripts/
│   ├── sync_sheet.py          # Google Sheet logbook → src/data/activities.json
│   ├── sync_berita.py         # Google Sheet berita → src/data/news.json
│   └── sync_grya.py           # pkp.go.id → src/data/grya.json
├── src/
│   ├── App.jsx                # seluruh halaman aplikasi
│   ├── index.css              # tema & gaya global (Tailwind CSS v4)
│   ├── components/
│   │   └── CoverageMap.jsx    # peta sebaran liputan (Leaflet)
│   ├── data/                  # data cadangan + koordinat kota (geo.js)
│   └── utils/
│       └── googleSheetSync.js # sinkron langsung dari Google Sheet
└── vite.config.js
```

**Teknologi:** React 19, Vite 6, Tailwind CSS 4, Leaflet / React-Leaflet, Lucide icons. Peta dasar © Esri & kontributor OpenStreetMap.

---

## Catatan

- Posisi titik di peta memakai koordinat perkiraan per kota (`src/data/geo.js`). Kota yang belum terdaftar otomatis ditempatkan di ibu kota provinsinya.
- pkp.go.id tidak bisa dibaca langsung dari browser (CORS), sehingga data Majalah GRYA diperbarui lewat script saat sync/deploy.

---

© 2026 Tim Peliputan & Publikasi — Biro Komunikasi Publik Kementerian PKP
