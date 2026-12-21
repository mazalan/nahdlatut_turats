# Master Plan — Studio Tahqiq, Digitalisasi & Kodikologi Pro (`/admin/digitize/[id]`)

> **Status:** Siap Review & Eksekusi · **Target Kualitas:** Masterpiece Filologi Digital Nahdlatut Turats (setara *eScriptorium*, *Transkribus*, *OpenITI*, & *TEI Publisher* — khusus Arab, Pegon, dan Jawi).

---

## 1. Prinsip Desain UI: Tenang, Lega, Tidak Membingungkan, & Premium

Studio filologi sering gagal dipakai karena terlalu penuh tombol dan membuat mata lelah. Prinsip visual yang kita kunci:
1. **True Full-Screen (`fixed inset-0 z-50 h-dvh w-screen`):** saat membuka proyek `/admin/digitize/[id]`, **sidebar admin & navbar disembunyikan total** — 100% layar menjadi ruang kerja tahqiq.
2. **Fokus Utama 2 Panel Bersih (`react-resizable-panels`):**
   - **Kiri (default 48%):** Gambar manuskrip beresolusi tinggi per halaman dengan kontrol halus yang hanya muncul rapi di floating bar tipis.
   - **Kanan (default 52%):** **1 Editor Teks Panjang Penuh dari Atas ke Bawah** (RTL Arab/Pegon/Jawi yang lega, nyaman dibaca, tidak terpotong kotak kecil).
   - Pembatas tengah dapat digeser bebas dan ukurannya tersimpan otomatis di `localStorage`.
3. **Progressive Disclosure (Alat Canggih Rapi di Drawer):**
   - **Top Command Bar ramping (`48px`):** `← Proyek` · Judul & progres · Navigasi halaman (`← Hal X / Y →`) + toggle **Filmstrip Thumbnail** · Upload PDF/Gambar · Batch OCR · Export · **Terbitkan ke Maktabah** · `Aa` & `Tema`.
   - **Panel Ilmuwan Kanan (Collapsible, default tertutup):** 4 tab terorganisir — **1. AI Muhaqqiq & Verifikasi Shamela/Turath**, **2. Apparatus Criticus**, **3. Lembar Kodikologi**, **4. Riwayat & Diff**. Saat ditutup, seluruh layar kembali lega hanya **Scan Kiri ↔ Teks Kanan**.
   - **Virtual Keyboard Arab + Pegon + Jawi** berupa panel mengambang (*toggle on/off*), tidak memakan layar jika tidak dibutuhkan.

---

## 2. Mesin Verifikasi & AI Muhaqqiq Berbasis Bukti Nyata (**MCP Shamela + MCP Turath + Lokal**)

Kelemahan terbesar AI biasa dalam dunia tahqiq adalah **halusinasi sitasi** (mengarang nomor hadis, halaman, atau nama kitab). Untuk menjamin **100% validitas ilmiah**, studio ini menggunakan arsitektur **Grounded Philology RAG**:

### Alur Verifikasi Anti-Halusinasi
1. **Seleksi Teks / Kueri:** Muhaqqiq mem-blok kalimat, potongan hadis, ayat, istilah fikih, nama tokoh, atau frase di sekitar kata buram pada editor → klik **Verifikasi Kitab** atau tanya di **AI Muhaqqiq**.
2. **Pencarian Paralel Nyata ke Korpus Klasik (Server-Side):**
   - **MCP `shamela.ws`** (`shamela_find`, `shamela_find_scoped`, `shamela_open`): mencari verbatim di 8.000+ kitab klasik (Tafsir, Kutubus Sunnah, Syarah Hadis, Fikih 4 Mazhab, Tarajim, Kamus).
   - **MCP `turath.io`** (`search_turath`, `get_page`, `get_book`, `get_author`): verifikasi halaman cetak, jilid (`ج`), halaman (`ص`), dan biografi pengarang.
   - **PostgreSQL Lokal (`maktabah_books`, `maktabah_pages`, `ulama`):** pencarian instan untuk kitab & ulama Nusantara yang sudah terarsip lokal.
3. **Bukti Sumber Verbatim Dulu, Baru Analisis AI:**
   - Server mengumpulkan cuplikan Arab asli + `book_name`, `author`, `volume`, `page`, dan `provider` (`shamela` | `turath` | `local`).
   - AI hanya boleh merangkum & menyusun rekomendasi tahqiq **berdasarkan bukti sumber yang benar-benar dikembalikan oleh MCP**.
   - Bila tidak ditemukan di korpus, sistem **jujur** menampilkan status **`Belum Terverifikasi di Korpus — Cek Manual`** (dilarang mengarang rujukan).
4. **Aksi 1-Klik Langsung dari Hasil Validasi:**
   - Badge sumber: **`✓ Terverifikasi Shamela`** · **`✓ Terverifikasi Turath`** · **`✓ Maktabah Lokal`**.
   - **`Intip Halaman Asli`:** membuka teks penuh halaman kitab sumber (`shamela_open` / `get_page`) di modal samping tanpa meninggalkan studio!
   - **`+ Sisipkan ke Apparatus`:** otomatis menyusun catatan kaki akademis (misal: `أخرجه البخاري في صحيحه، ج ١، ص ٤٥`) langsung masuk ke **Apparatus Criticus** halaman aktif!

### 6 Kemampuan Utama AI Muhaqqiq + MCP
| Fitur | Cara Kerja | Manfaat Nyata Muhaqqiq |
| --- | --- | --- |
| **1. Takhrij Hadis & Atsar** | Cari frase matan hadis di kategori Hadis/Syarah (`shamela_find_scoped` + `search_turath`) → tampilkan sumber sahih + jilid/halaman + teks pembanding. | Validasi hadis instan tanpa buka banyak tab & anti-halusinasi. |
| **2. Takhrij Ayat & Tafsir** | Identifikasi surat/ayat + cari penjelasan singkat di korpus Tafsir (`shamela_find_scoped`). | Memastikan penulisan rasm/ayat `﴿...﴾` benar 100%. |
| **3. Cek Kata Buram (*Muqabalah Sumber*)** | Ambil 4–6 kata di sekitar kata buram/terpotong → cari paralel di Shamela/Turath + analisis gambar scan dengan Vision AI → sajikan 3 kandidat paling akurat. | Menyelamatkan bacaan naskah tua yang tintanya luntur/berlubang. |
| **4. Tarjamah A'lam (Biografi Tokoh)** | Cari nama tokoh/ulama di kategori Tarajim (*Siyar A'lam*, *al-A'lam*) via Shamela/Turath + tabel `ulama` lokal. | Menulis catatan biografi ringkas tokoh yang disebut di naskah. |
| **5. Syarah Istilah Gharib & Lughah** | Cari definisi istilah fikih/bahasa klasik di kamus (*Lisan al-'Arab*, *al-Qamus*) via Shamela/Turath. | Memudahkan penyusunan ta'liq istilah sulit & kosa kata Pegon. |
| **6. Crop Vision OCR + Tasykil + Terjemah** | Potong kotak area tertentu di scan → kirim ke Vision AI; tasykil otomatis ber-guard integritas konsonan; terjemah cepat Ilmiah/Pesantren. | Memperbaiki 1 baris/catatan pinggir tanpa mengulang OCR seluruh halaman. |

---

## 3. Fitur Inti Studio Kiri & Kanan

### Panel Kiri — **Deep-Zoom Manuscript Lab (`openseadragon`)**
- Zoom super tajam tanpa pecah + drag pan + mini-navigator sudut + rotasi bebas `0–360°` + flip.
- **Penggaris Baris (*Line Ruler*):** garis panduan horizontal transparan yang bisa digeser vertikal mengikuti baris naskah.
- **Preset Restorasi Visual Kertas Tua (Non-Destruktif di Browser):** *Asli*, *Tinta Pudar*, *Binarisasi Hitam-Putih*, *Inversi Negatif* (tinta tembus/luntur), *Reduksi Bercak Kuning Dluwang*, plus slider Kontras/Kecerahan/Saturasi.
- **Region Annotation & Crop OCR:** gambar kotak area (*Matan*, *Syarah*, *Hasyiyah*, *Kolofon*, *Cap/Stempel*, *Iluminasi*, *Lakuna*) dan jalankan **OCR Area Terpilih**.

### Panel Kanan — **Full-Height RTL Transcription & Tahqiq Editor**
- **Tab 1 — Naskah Penuh (Default):** 1 kanvas teks RTL panjang dari atas ke bawah dengan nomor baris, ukuran font fleksibel, dan toolbar sisip cepat:
  - Huruf Pegon & Jawi: `چ ڠ ڤ گ ڽ ۏ ࢴ ݢ`
  - Tanda filologi: `﴿ ﴾` · `« »` · `[...]` (tambahan muhaqqiq) · `[بياض]` (lakuna) · `[كذا]` (*sic*) · `اهـ`
  - Chip **Kata Ragu (`uncertainWords`)**: klik untuk sorot & lompat di teks.
- **Tab 2 — Terstruktur (*Matan · Syarah · Hasyiyah*):** pemisahan eksplisit untuk *typesetter* White-Paper Reader `/kitab/[slug]`.
- **Tab 3 — Muqabalah / Diff (`diff`):** perbandingan kata-per-kata (RTL-safe, highlight hijau/merah) antara **OCR Mentah vs Suntingan Tahqiq** atau antar **Saksi Naskah (`أ` vs `ب`)**, lengkap dengan persentase akurasi (*Edit Similarity*).

### Drawer Kanan (4 Tab)
1. **AI Muhaqqiq & Verifikasi (Shamela + Turath + Lokal)** — termasuk *Intip Halaman Sumber* & *1-Klik Masuk Apparatus*.
2. **Apparatus Criticus (*Furuq an-Nusakh*, *Takhrij*, *Ta'liq*)** — otomatis jadi catatan kaki bernomor `(١) (٢)` saat diterbitkan ke `/kitab/[slug]`.
3. **Lembar Kodikologi Standar Filologi** — Siglum, Koleksi, Bahan (Dluwang/Eropa), Watermark, Dimensi (cm), Jumlah Baris, Khat, Tinta/Rubrikasi, *Ta'qibah* (kata alihan), Kolofon (penyalin/tahun/tempat), Kondisi Fisik, + tombol **Sinkron ke `/inventaris`**.
4. **Riwayat Revisi & Kualitas** — snapshot otomatis OCR mentah vs hasil tahqiq.

---

## 4. Perbaikan Penting Infrastruktur & Skema Database

### A. Hybrid Storage (Lokal ↔ Cloudflare R2)
- Menghapus blokir `503: Cloudflare R2 belum dikonfigurasi` di `/api/digitize/upload/*` dan `/api/digitize/ocr`.
- Mengikuti `storage_configs` (`/admin/settings`): bila driver aktif `local`, scan disimpan aman di storage lokal (cek MIME + *magic bytes*, nama UUID, non-executable) dan dibaca server untuk Vision OCR; bila nanti Bos pindah ke R2, seluruh file ikut termigrasi 1-klik.

### B. Migrasi Aditif `drizzle/0013_tahqiq_studio_pro.sql`
- `digitization_projects`:
  - `codicology_json` (JSONB lembar kodikologi lengkap)
  - `witnesses_json` (JSONB daftar saksi naskah `أ`/`ب`/`ج`)
- `digitization_pages`:
  - `raw_ocr_snapshot` (teks OCR awal untuk *diff* & metrik kualitas)
  - `unified_text_ar` (isi editor panjang penuh)
  - `apparatus_notes` (JSONB array catatan *apparatus criticus* lengkap dengan metadata verifikasi Shamela/Turath)
  - `region_annotations` (JSONB kotak area pada scan)
  - `catchword_ar` (*ta'qibah* / kata alihan)

### C. Library Tambahan (Ringan & React 19 Ready)
- `react-resizable-panels` (split-pane IDE profesional + simpan ukuran otomatis)
- `openseadragon` + `@types/openseadragon` (deep-zoom manuskrip standar museum dunia)
- `diff` + `@types/diff` (muqabalah & revision diff RTL-safe)
- Generator **TEI-XML P5**, **Markdown**, & **Print Tahqiq** murni TypeScript (0 dependency berat)

### D. Keamanan (OWASP Top 10)
- Semua API (`/api/digitize/upload`, `/api/digitize/ocr`, `/api/digitize/verify`, `/api/digitize/copilot`, `/api/digitize/export`) wajib `requireMenuPermission('digitize', ...)`, Zod allow-list, kuota AI harian, sanitasi HTML/XML (`escapeXml` untuk TEI-XML), validasi path lokal anti path-traversal, Anti-SSRF, dan Audit Log.

---

## 5. Rencana Eksekusi Bertahap (4 Tahap Atomik)

1. **Tahap 1 — Fondasi Hybrid Storage, Migrasi `0013`, & Full-Screen Split Studio:**
   - Perluas skema + buat `drizzle/0013_tahqiq_studio_pro.sql`.
   - Aktifkan upload & OCR untuk **Lokal + R2** (hapus error 503).
   - Sembunyikan `AdminShellClient` di `/admin/digitize/[id]` (`fixed inset-0 h-dvh w-screen`).
   - Pasang `react-resizable-panels`, `openseadragon`, `diff`.
   - Bangun **Kiri: Manuscript Deep-Zoom Lab** (zoom/pan/rotate, preset restorasi kertas tua, penggaris baris, region box + Crop OCR) & **Kanan: Editor Panjang Penuh RTL** + Tab Terstruktur + Tab Muqabalah Diff + Toolbar Pegon/Jawi + Virtual Keyboard mengambang.
2. **Tahap 2 — Mesin Verifikasi MCP (`Shamela` + `Turath` + `Lokal`) & AI Muhaqqiq:**
   - Perluas `src/lib/maktabah/mcp-client.ts` dengan fungsi pencarian mendalam (`searchShamelaSnippets`, `searchTurathSnippets`, `openUpstreamPageForTahqiq`).
   - Bangun `POST /api/digitize/verify` (pencarian terverifikasi paralel Shamela + Turath + Lokal, 0 halusinasi) & `POST /api/digitize/copilot` (AI Muhaqqiq berbasis bukti + Vision Crop OCR + Takhrij + Bantu Baca Kata Buram + Tasykil + Terjemah + Chat).
   - Bangun Drawer Tab **AI Muhaqqiq & Verifikasi** dengan tombol **Intip Halaman Asli** dan **1-Klik Masuk Apparatus**.
3. **Tahap 3 — Apparatus Criticus, Lembar Kodikologi & Sinkron Inventaris:**
   - Panel **Apparatus Criticus** (*Furuq an-Nusakh*, *Takhrij*, *Ta'liq*), panel **Lembar Kodikologi** lengkap + tombol **Sinkron ke `/inventaris`**, serta panel **Riwayat & Metrik Kualitas**.
4. **Tahap 4 — Export TEI-XML P5 / Markdown / Print + Terbit ke Maktabah + Verifikasi Penuh:**
   - Bangun `GET /api/digitize/export` (`tei-xml`, `markdown`, `html-print`) + perbarui aksi **Terbitkan ke Maktabah** agar catatan *apparatus* otomatis terformat rapi sebagai hasyiyah di `/kitab/[slug]` dan mendukung pilihan kategori `Kitab Nusantara`.
   - Unit tests baru (`tests/unit/tahqiq-studio.test.ts`), `tsc --noEmit`, `eslint`, `vitest run`, `next build --webpack`, update `docs/03-decision-log.md`, dan commit atomik.
