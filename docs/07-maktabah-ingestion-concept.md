# Konsep Arsitektur: Menampilkan & Mengelola Seluruh Kitab dari Shamela & Turath.io

> **Status:** Konsep Teknis Terkunci (Siap Dieksekusi Bertahap)  
> **Konteks:** Membahas fakta teknis `mcp.shamela.ws` dan `mcp.turath.io`, strategi agar **pengunjung merasakan katalog sangat luas sejak hari pertama**, sekaligus **mengubah koleksi menjadi 100% milik lokal Nahdlatut Turats** secara bertahap, aman, hemat VPS, dan bebas *rate-limit*.

---

## 1. Fakta Teknis Resmi dari Kedua MCP Server

Berdasarkan inspeksi langsung schema tool MCP yang terpasang:

| Platform | Tool yang Tersedia | Keunggulan | Batasan Penting |
| --- | --- | --- | --- |
| **`mcp.shamela.ws`** | `shamela_find`, `shamela_find_scoped`, `shamela_open`, `shamela_open_many` | Kualitas teks tinggi, pemisahan tegas **`field: "body"`** vs **`field: "footnotes"`**, **40 kategori disiplin ilmu**, `shamela_open_many` bisa buka hingga **8 halaman + context `0..3`** per panggilan (`max_total_chars: 64.000`), ada `citation.markdown` | **Bukan API dump/ekspor massal.** Dirancang untuk pencarian & pembacaan per halaman/bab. |
| **`mcp.turath.io`** | `discover_turath`, `get_book`, `search_turath`, `get_page` | Punya **`discover_turath`** khusus metadata (`books`, `authors`, `cats`, + *corpus counts*), dan **`get_book(include_indexes: true)`** untuk mengambil **Fihris/TOC lengkap!** | `discover_turath` cap `50` hasil/call; `search_turath` maksimal halaman `1..10` & eksplisit **tidak menyediakan bulk download**; `get_page` hanya 1 halaman/call. |

> **Kesimpulan Arsitek:**  
> Jangan pernah mencoba *scrape* seluruh 8.000+ kitab sekaligus lewat MCP dalam satu malam — akan langsung terkena *rate-limit* / blokir IP dan membengkakkan disk VPS. Gunakan **Arsitektur Hybrid 4 Lapis** di bawah ini.

---

## 2. Arsitektur Hybrid 4 Lapis (Rasa "Semua Kitab Ada" + Kepemilikan Lokal)

```mermaid
flowchart TD
  U["Pengunjung di /kitab"] --> S{"Cari / Jelajah Katalog"}
  S --> L1["Lapis 1: PostgreSQL Lokal (<20ms)"]
  S --> L2["Lapis 2: Live Federated Discovery<br/>(discover_turath + shamela_find)"]
  L2 --> C["Cache Metadata 24 Jam +<br/>Tampilkan di Rak dgn Cover Generatif"]
  C --> O["User Klik Salah Satu Kitab"]
  L1 --> O
  O --> R["Lapis 3: On-Demand Read-Through<br/>1) Simpan Metadata & Fihris (turath.get_book)<br/>2) Tarik Hlm N + Footnotes (shamela_open_many)<br/>3) Silent Prefetch N+1..N+3 ke PostgreSQL"]
  O --> H["Lapis 4: Background Harvester Queue<br/>(maktabah_sync_jobs + CLI Worker sopan)"]
  H --> PG[("PostgreSQL Lokal + Arsip R2<br/>100% Milik Nahdlatut Turats")]
  R --> PG
```

### Lapis 1 — Katalog Lokal Instan (PostgreSQL)
- Semua kitab yang sudah terdaftar (`maktabah_books`) dan halaman yang sudah tersimpan (`maktabah_pages`) tampil instan (`<20ms`) tanpa panggilan keluar apa pun.
- Menjadi **prioritas utama** dalam pencarian dan beranda `/kitab`.

### Lapis 2 — *Live Federated Discovery* (Katalog Terasa Sangat Luas!)
- Saat user mengetik kata kunci atau memfilter salah satu dari **40 disiplin ilmu** dan hasil lokal masih sedikit:
  - Server Next.js memanggil `discover_turath(kind="books", q=...)` dan/atau `shamela_find(keywords=[...], category_ids=[...])`.
  - Hasil eksternal **di-normalisasi & di-deduplikasi** terhadap tabel lokal berdasarkan:
    1. `shamelaBookId` / `turathBookId`
    2. `arabicNormalized` (tanpa harakat & normalisasi `أ إ آ ى ة`) + kemiripan nama pengarang
  - Ditampilkan **mulus di rak buku yang sama** lengkap dengan **Cover Kitab Generatif 5 tema**, *tanpa* mengekspos label "dari Shamela/MCP".
  - Metadata pencarian di-cache di PostgreSQL/Redis (`24 jam`) agar query berulang gratis & kilat.

### Lapis 3 — *On-Demand Registration + Smart Read-Through* (Sudah Mulai Terpasang!)
Begitu **1 pembaca** membuka kitab dari hasil discovery yang belum ada di DB lokal:
1. Server otomatis **mendaftarkan** record ke `maktabah_books` (`syncStatus: 'partial'`).
2. Server memanggil `turath.get_book(include_indexes: true)` (bila ID Turath tersedia) untuk langsung mengisi **Fihris / Daftar Isi (`maktabah_toc`)** secara utuh.
3. Halaman yang diminta (`N`) + **footnotes** diambil via `shamela_open_many` (`context: 1` sehingga `N-1, N, N+1` ikut tersimpan sekali jalan!), di-parse **Matan / Syarah / Hasyiyah**, dinormalisasi, lalu **di-UPSERT permanen ke PostgreSQL**.
4. Saat user membaca, browser diam-diam memanggil `GET /api/maktabah/prefetch` untuk halaman berikutnya (`N+1..N+3`).
5. **Hasil:** Begitu 1 kitab ramai dibaca, isinya otomatis pindah 100% ke server kita tanpa kerja manual!

### Lapis 4 — *Background Harvester* Terkontrol (Untuk Kitab Inti Pesantren)
Untuk **100–500 kitab rujukan utama** (Fikih Syafi'i, Tafsir, Kutubus Sittah, Syarah Hadis, Nahwu/Sharaf, Balaghah, Tasawuf, dan karya ulama Nusantara):
- Admin menekan tombol **"Masukkan Antrean Sync"** di `/admin/maktabah` → membuat job di `maktabah_sync_jobs`.
- Worker CLI `scripts/harvest-maktabah.ts` (berjalan di cron / worker container terpisah di Easypanel) memproses antrean dengan aturan sopan:
  - Batch **`shamela_open_many`**: maksimal **6–8 halaman per request**.
  - **Rate limiter internal:** jeda `1000–1500ms` antar batch.
  - **Exponential backoff** otomatis bila server upstream mengembalikan HTTP `429` / `5xx`.
  - **Checkpoint resume:** menyimpan `syncedPages` terakhir sehingga bila VPS restart, lanjut dari halaman terakhir (tidak mengulang dari 1!).
  - **Proteksi Tashih Lokal:** `ON CONFLICT DO NOTHING` / cek `WHERE is_curated_local = false` — suntingan tim pentashih Nahdlatut Turats **tidak pernah tertimpa**.

---

## 3. Strategi Penyimpanan Hemat Biaya VPS (Penting untuk Skala Ribuan Kitab!)

Bila suatu hari koleksi berkembang dari ratusan ke **ribuan kitab** (jutaan halaman):

| Komponen | Lokasi Ideal | Alasan Teknis |
| --- | --- | --- |
| **Metadata Kitab, Kategori, Pengarang, Fihris (`TOC`)** | **PostgreSQL** (`maktabah_books`, `maktabah_toc`) | Ukuran kecil (~50–200 MB untuk 8.000+ kitab), butuh query relasional, filter cepat & JOIN dengan tabel `ulama`. |
| **Isi Halaman Kitab Aktif / Populer / Ter-kurasi** | **PostgreSQL** (`maktabah_pages`) | Mendukung full-text search Arab, toggle harakat, & foreign key ke `maktabah_translations` / `verifiedBy`. |
| **Arsip Penuh Kitab Besar Multi-Jilid (Dingin / Jarang Dibuka)** | **Cloudflare R2** (`books/{slug}/vol-{v}.json.gz`) | Sangat murah (**zero egress fee**!), tidak memenuhi RAM/disk PostgreSQL VPS Easypanel. Saat dibuka, server membaca & cache per bab di Redis/PG! |
| **Cache Terjemahan AI & Tasykil Berharakat** | **PostgreSQL** (`maktabah_translations` & `bodyDiacritizedAr`) | Sekali user login men-generate, **publik gratis membaca selamanya** tanpa biaya API berulang. |

> **Estimasi Kasar Kapasitas:**
> - **100 kitab rata-rata 500 hlm** = ~50.000 halaman ≈ **120–200 MB** teks bersih di PostgreSQL (sangat ringan untuk VPS kecil!).
> - **1.000 kitab** ≈ **1,5–2,5 GB** teks bersih (masih sangat aman di VPS Easypanel 40–80 GB SSD).
> - **8.000+ kitab lengkap** ≈ **15–25 GB** teks + indeks (disarankan hibrid: metadata & pencarian di PG + bundle arsip di **Cloudflare R2**).

---

## 4. Strategi Deduplikasi & Kualitas Data (Shamela ↔ Turath)

Karena banyak kitab yang sama ada di **Shamela** *dan* **Turath.io** dengan ID berbeda, gunakan tabel kanonik tunggal (`maktabah_books`) dengan aturan pencocokan:
1. Cocokkan ID eksternal exact (`shamelaBookId` atau `turathBookId`).
2. Jika ID baru belum ada, cek kesamaan: `arabicNormalized(titleAr)` + `arabicNormalized(authorNameAr)`.
3. **Aturan Sumber Terbaik (*Best-of-Both*):**
   - **Fihris / Metadata & Pencarian Awal:** utamakan **`turath.io`** (`get_book` punya struktur TOC sangat rapi).
   - **Isi Halaman & Catatan Kaki (`footnotes`):** utamakan **`shamela.ws`** (`field: "body"` & `field: "footnotes"` terpisah bersih untuk layout Matan/Syarah/Hasyiyah kita!).
   - **Koreksi Tim Pesantren:** selalu menang mutlak (`isCuratedLocal = true`).

---

## 5. Rencana Implementasi Bertahap (Sprint 10 — Opsional)

Jika Bos siap mengeksekusi konsep ini ke kode:
1. **Sprint 10A — Live Federated Search `/api/maktabah/discover`:**
   - Tambahkan `discoverTurathBooks()` & `searchShamelaBooks()` di [mcp-client.ts](file:///Users/aaaa/Documents/project/nahdlatut_turats/src/lib/maktabah/mcp-client.ts) + normalizer/deduplicator.
   - Integrasikan tab **"Cari di Seluruh Khazanah"** di `/kitab` sehingga hasil lokal + eksternal menyatu dalam rak **Cover Kitab Generatif**.
2. **Sprint 10B — Auto-Import Saat Klik Kitab:**
   - Route `/kitab/import` (POST / server action) yang otomatis mendaftarkan kitab dari hasil discovery ke `maktabah_books` + menarik TOC `turath.io` + redirect langsung ke `/kitab/[slug]`!
3. **Sprint 10C — CLI Harvester & Monitor Antrean Admin:**
   - Buat `scripts/harvest-maktabah.ts` dengan resume checkpoint & backoff `429`.
   - Upgrade `/admin/maktabah` dengan tombol **"Sync Penuh"** & progress bar live dari `maktabah_sync_jobs`.
4. **Sprint 10D — Tier Arsip R2 (`books/{slug}/vol-{v}.json.gz`):**
   - Opsi kompresi & offload otomatis ke Cloudflare R2 bila suatu kitab sudah `complete` dan berjumlah > 3.000 halaman.

---

## 6. Catatan Keamanan, Etika & Hak Cipta
- **Identitas & Rate Limit:** Gunakan `User-Agent` jelas, batasi concurrency (`1–2` request paralel maks), jeda sopan, dan hormati header `Retry-After`.
- **Anti-SSRF & Allow-List Endpoint:** URL MCP hanya diambil dari environment server (`SHAMELA_MCP_URL`, `TURATH_MCP_URL`), tidak pernah dari input pengguna.
- **Anti-Abuse Publik:** Endpoint `/api/maktabah/discover` dan auto-import wajib diberi **Redis rate limiting** (mis. 20 req/menit/IP) agar bot/crawler tidak memicu ledakan traffic ke server upstream maupun DB kita.
- **Rujukan Akademis:** Tetap tampilkan sitasi edisi cetak yang rapi di footer setiap halaman kitab dan catat provenance di kolom internal admin (`shamelaBookId` / `turathBookId`).
