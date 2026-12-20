# Phase 3 Master Plan — Studio Digitalisasi Kitab, Full 8.6k Catalog & Smart Typesetter (Sprint 11 – Sprint 13)

> **Tujuan Dokumen:** Blueprint teknis terperinci untuk 3 peningkatan utama Nahdlatut Turats yang disepakati bersama Bos:
> 1. **Katalog Lengkap ~8.609 Kitab** + Redesign UX `/kitab` + Halaman Info Kitab (`بِطَاقَةُ الْكِتَابِ`) Premium (**Sprint 11**)
> 2. **Smart Structural Typesetter** di Reader `/kitab/[slug]` agar tata letak halaman terasa seperti kitab cetakan kelas atas (**Sprint 12**)
> 3. **Studio Digitalisasi Kitab (`/admin/digitize`)** — Khidmah utama konversi scan/PDF kitab tua & langka ke teks digital ter-tashih via Vision AI OpenAI-Compatible (**Sprint 13**)

---

## 1. Sprint 11 — Full ~8.609 Catalog, Redesign `/kitab` & Info Kitab Premium

### A. Database & Indexer Lengkap (`~8.609 Kitab`)
- **Ekspansi `maktabah_books` (`src/db/schema/maktabah.ts` + migrasi `0007`):**
  - Tambah kolom `bookInfoAr` (`text`, nullable) untuk menyimpan `meta.info` lengkap dari Turath/Shamela (Judul, Pengarang + wafat, Pentahqiq `بعناية`, Penerbit `الناشر`, Cetakan `الطبعة`, catatan penomoran `[...]`).
  - Tambah kolom `turathAuthorId` (`integer`, nullable, indexed) untuk pengelompokan per pengarang (3.192 pengarang).
- **Upgrade Indexer `scripts/sync-maktabah-catalog.ts`:**
  - Tambah mode `--full`: menyisir **seluruh korpus 8.609 kitab** secara sistematis dengan kombinasi:
    1. Daftar 40 kata kunci disiplin + seluruh 28 huruf Arab tunggal & kombinasi 2-huruf produktif via `discover_turath(kind="books", limit=50)` + `discover_turath(kind="authors", limit=50)`.
    2. Checkpoint progres di stdout & idempoten (`onConflictDoNothing` pada `turath_book_id`), jeda sopan `250–350ms`.
    3. Estimasi total ukuran di PostgreSQL: **~3–5 MB** untuk ~8.609 baris metadata!
- **Pagination Server-Side di `/kitab` & `GET /api/maktabah/books`:**
  - Karena katalog akan menampung **8.600+ kitab**, `/kitab` tidak boleh memuat 8.600 baris sekaligus ke browser!
  - Buat endpoint `GET /api/maktabah/books?page=1&limit=24&rumpun=...&categoryId=...&q=...` dengan **SQL `LIMIT/OFFSET` + `COUNT(*)` agregasi kategori** (anti-N+1, index pada `category_id` & `arabic_normalized`).

### B. Redesign UX Katalog `/kitab`
- **Desktop:** Layout 2 kolom bersih:
  - **Sidebar Kategori Kiri (`w-[270px]` sticky):** 7 Rumpun Utama dalam bentuk **accordion rapi** → 40 disiplin ilmu di dalamnya dengan *badge* jumlah kitab dari agregasi SQL.
  - **Area Rak Utama:** Kotak pencarian otomatis (*live auto-search* `280ms` debounce) + filter aktif + grid kartu buku + pagination rapi.
- **Mobile / Tablet Portrait:** Tombol filter **"Kategori (40)"** membuka *bottom-sheet* rapi + bar pencarian selalu terjangkau.
- **Kartu & Sampul Kitab (`BookCover.tsx` + `MaktabahCatalogClient.tsx`):**
  - Judul kitab Arab wajib `dir="rtl" lang="ar" text-right` dengan ukuran & *line-height* nyaman.
  - **Hapus duplikasi judul:** jika `titleLatin === titleAr` (atau mengandung huruf Arab), tampilkan 1 judul Arab saja yang lega — jangan diulang dobel!
  - **Nama pengarang diperbesar & kontras tinggi** (`text-xs`/`text-[13px]` di kartu dan `text-[12.5px]` di sampul, `dir="rtl"` untuk nama Arab).
- **Animasi Loading Nyaman:**
  - **Shimmer Book-Card Skeleton** saat mengetik pencarian, pindah kategori, atau pindah halaman.
  - **Top Progress Bar tipis** & status halus saat kartu kitab diklik untuk dibuka.

### C. Redesign Halaman Informasi Kitab (`بِطَاقَةُ الْكِتَابِ`)
- **Parser Bibliografi (`src/lib/maktabah/info-parser.ts`):**
  - Memecah `bookInfoAr` (baris `الكتاب:`, `المؤلف:`, `بعناية:`, `المحقق:`, `الناشر:`, `الطبعة:`, `عدد الأجزاء:`, `مصدر الكتاب:`, dan catatan kurung siku `[...]`) menjadi pasangan `{ labelAr, labelId, value }` yang terstruktur.
  - Otomatis backfill `bookInfoAr` saat membuka kitab lama seperti `kitab-t-37648` atau `kitab-t-35120`.
- **Tampilan Premium di `BookInfoSheet`:**
  - Ornamen bingkai ganda klasik + medali judul Arab besar + sub-judul Latin (jika berbeda).
  - Tabel kartu bibliografi RTL rapi (Pengarang, Pentahqiq, Penerbit, Cetakan, Jumlah Jilid, Total Halaman, Catatan Penomoran).
  - **Navigasi Cepat Jilid (`ج ١` · `ج ٢` · ... · `ج ١١`)** dan pratinjau 3–5 **Bab Utama** dari Fihris + tombol **"Mulai Membaca ←"**.

---

## 2. Sprint 12 — Smart Structural Typesetter untuk Reader Kitab (`/kitab/[slug]`)

Mengubah teks halaman mentah menjadi **tata letak cetakan kitab kelas atas** (terinspirasi cetakan Dar al-Minhaj / Dar al-Kutub al-Ilmiyyah):

### A. Parser Struktur Blok (`src/lib/maktabah/typesetter.ts`)
Menghasilkan AST blok terstruktur (`KitabBlock[]`) dari teks halaman + metadata `toc` bab pada halaman tersebut:
1. **`chapter_title` (Judul Bab Utama `level 1`):**
   - Dideteksi dari `<span data-type="title">` yang cocok dengan `level 1` TOC atau pola `كتاب ...` / `مقدمة`.
   - Dirender dengan **Kartus Ornamen Islami SVG (*Zukhruf*)** terpusat, tipografi tebal berwibawa, & spasi lega.
2. **`section_title` (Sub-Bab / Fasal `level 2–3`):**
   - Pola `فصل` / `باب` / `مسألة` / heading TOC `level >= 2`.
   - Dirender dengan aksen garis emas halus & tipografi bold terukur.
3. **`chapter_divider_page` (Halaman Pembuka Bab Tunggal):**
   - Seperti halaman 2 di `kitab-t-37648` yang isinya murni 1 judul bab (`فضل العلم والعلماء`): otomatis mendeteksi halaman bertipe *title-only* lalu menampilkannya **terpusat vertikal di tengah halaman dalam bingkai ornamen penuh**.
4. **`quran_verse` / Inline Ayat `﴿ ... ﴾`:**
   - Gaya khusus sedikit lebih tegas dengan aksen warna zamrud/emas lembut (tetap mudah dibaca pada 3 tema: Putih, Krem, Malam).
5. **`mamzuj_matan` (Syarah *Mamzuj* Otomatis):**
   - Mendeteksi pola syarah *mamzuj* klasik seperti *Fath al-Qarib* (`(بسم الله الرحمن الرحيم) أبتدئ كتابي هذا`): frasa matan Arab di dalam tanda kurung `(...)` (bukan nomor catatan kaki `(١)`) **otomatis ditebalkan** (`font-bold`) agar pembaca pesantren langsung membedakan Matan & Syarah dalam 1 lirikan!
6. **Tombol Salin Teks Halaman Bersih:**
   - Selain teks 100% *selectable*, sediakan tombol 1-klik **"Salin Teks"** (menyalin teks Arab bersih + sitasi akademis halaman).

---

## 3. Sprint 13 — Studio Digitalisasi Kitab (`/admin/digitize` — Khidmah Turats)

Fitur inti untuk mendigitalkan **kitab tua, cetakan batu (*lithograph*), dan manuskrip langka (Arab, Pegon, Jawi)** menjadi kitab digital utuh di Maktabah Nahdlatut Turats.

### A. Skema Database (`src/db/schema/digitization.ts` + migrasi `0008`)
- **`digitization_projects`**:
  - `id`, `titleAr`, `titleLatin`, `authorNameAr`, `authorNameLatin`, `categoryId` (FK `maktabah_categories`), `scriptType` (`arab|pegon|jawi`), `editionInfo`, `status` (`draft|processing|reviewing|published`), `totalPages`, `processedPages`, `reviewedPages`, `publishedBookId` (FK nullable `maktabah_books`), `createdBy` (FK `users`), `createdAt`, `updatedAt`.
- **`digitization_pages`**:
  - `id`, `projectId` (FK cascade), `pageNumber` (int), `imageR2Key`, `imageUrl`, `status` (`queued|processing|ocr_done|reviewed|failed`), `headingAr`, `matanAr`, `syarahAr`, `footnotesAr`, `uncertainWords` (`jsonb string[]`), `ocrModelUsed`, `errorMessage`, `reviewedBy` (FK `users`), `updatedAt`. Unique index `(projectId, pageNumber)`.
- **Ekspansi `ai_provider_configs`:** tambah kolom `visionModelName` (mis. `gemini-2.5-flash` / `gpt-4o`) agar Super Admin bisa memilih model Vision terbaik terpisah dari model teks biasa (tetap terenkripsi **AES-256-GCM + Anti-SSRF**).
- **Menu Admin RBAC:** Tambah menu `menu-digitize` (`/admin/digitize`, *"Studio Digitalisasi"*) di bawah grup **Khazanah & Turats** (`rbac-defaults.ts` & seed).

### B. Alur Teknis (Ringan di VPS, Anti-Timeout & Bebas Bug)
1. **Upload Multi-Sumber (PDF & Batch Gambar JPG/PNG/WebP):**
   - Untuk **PDF multi-halaman**: dipecah per halaman langsung di **browser** memakai `pdfjs-dist` → dirender ke canvas `scale` optimal (lebar maks `1600px`) → diekspor ke **WebP kualitas 0.85** → diunggah ke **Cloudflare R2** lewat `POST /api/media/presign` + `confirm` (cek *magic bytes*!).
   - Untuk **foto/scan gambar**: langsung dikompresi ringan & diunggah batch ke R2.
   - **Keuntungan:** VPS Easypanel sama sekali tidak memikul beban RAM render PDF!
2. **Konversi AI Vision Per Halaman (`POST /api/digitize/ocr`):**
   - RBAC guard (`digitize`, `update`), rate-limited, memanggil **OpenAI-Compatible Vision API** (`image_url` base64/signed R2) dengan **JSON Schema Prompt Codicology**:
     ```json
     {
       "headingAr": "باب الطهارة",
       "matanAr": "...",
       "syarahAr": "...",
       "footnotesAr": "(١) ...",
       "uncertainWords": ["الكلمة غير الواضحة"]
     }
     ```
   - UI menjalankan proses per halaman (*sequential queue* 1–2 halaman paralel dengan progress bar real-time, tombol **Jeda / Lanjutkan**, dan **Retry** bila 1 halaman gagal — tidak pernah *timeout*!).
3. **Workspace Pentashihan *Split-Screen* (`/admin/digitize/[id]`):**
   - **Kiri (Viewer Scan Asli):** Zoom (`50%–300%`), drag pan, putar `90°`, serta slider **Kontras & Kecerahan** untuk halaman tua yang buram.
   - **Kanan (Editor Pentashihan RTL):** Field terpisah **Judul Bab**, **Matan**, **Syarah**, **Hasyiyah**, daftar **Kata Ragu (`uncertainWords`)** untuk pengecekan cepat, tombol **Re-OCR Halaman Ini**, dan shortcut **`Ctrl+S`** (simpan) / **`Ctrl+Enter`** (tandai *Tersahihkan* & pindah ke halaman berikutnya).
4. **1-Klik "Terbitkan ke Maktabah" (`publishDigitizationProjectAction`):**
   - Secara transaksional membuat/memperbarui record di `maktabah_books` (`syncStatus: 'complete'`, `isCuratedLocal: true`), seluruh halaman di `maktabah_pages`, dan otomatis menyusun `maktabah_toc` dari seluruh `headingAr`!
   - Kitab langsung muncul di `/kitab` dengan **Cover Generatif**, **Layout Kitab Kertas Putih 2-Hal/1-Hal/Scroll**, **Animasi 3D Flip**, bisa disalin teksnya, di-toggle Harakat, & diterjemahkan AI!

---

## 4. Checklist Verifikasi Wajib Setiap Sprint
- Context7 check sebelum pasang library baru (mis. `pdfjs-dist` di Sprint 13).
- TypeScript `strict: true` + `noUncheckedIndexedAccess: true` (zero `any`).
- Anti-N+1 SQL queries & pagination wajib.
- RBAC server-side DAL + Zod allow-list + sanitasi + audit log.
- Vitest unit tests lulus (`info-parser`, `typesetter`, `digitization` validators).
- `tsc --noEmit` + `eslint .` + `vitest run` + `next build --webpack` lulus 100% sebelum commit atomik.
