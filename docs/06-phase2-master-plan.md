# Phase 2 Master Implementation Plan — Nahdlatut Turats (Sprint 5 – Sprint 9)

> **Tujuan Dokumen:** Blueprint teknis terperinci (ERD, arsitektur, keamanan, UX/UI, kontrak modul, dan checklist per sprint) yang dirancang pada sesi planning agar eksekusi bertahap di **Sprint 5–9** berjalan presisi, anti-bias, bebas N+1, dan sesuai standar senior engineer di [AGENTS.md](../AGENTS.md).

---

## 1. Ringkasan 5 Pilar Ekspansi (Terkunci bersama Bos)

| Pilar | Cakupan Utama | Keputusan Kunci |
| --- | --- | --- |
| **1. WordPress-Class CMS** | Posts (Artikel/Berita/Resensi/Sanad), Static Pages (`/[slug]`), Kategori/Tag hierarkis, Media Library R2, Revision History, Schedule Publish, SEO per-post, **Tiptap Block Editor** (mendukung blok Arab RTL `dir="rtl"` & footnotes) | Simpan dual format (`body_json` Tiptap + `body_html` tersanitasi ketat di server) |
| **2. Maktabah Kitab Online** | Hybrid **MCP `shamela.ws` + `turath.io`** → **Read-Through + Smart Prefetch (N..N+3) + Background Harvester** ke PostgreSQL lokal, **Cover Kitab Generatif** per 40 kategori, **Layout Kitab Kertas Putih Modern** (Matan · Syarah · Hasyiyah/Footnotes), **Toggle Harakat** (Gundul deterministik vs Berharakat cache + koreksi pentashih) | 100% terasa native milik Nahdlatut Turats; `is_curated_local = true` melindungi hasil tashih tim dari overwrite sync |
| **3. Terjemah AI & Tasykil** | OpenAI-Compatible API (`base_url`, `model`, `api_key`) dikonfigurasi dari **Pengaturan Super Admin**, terenkripsi **AES-256-GCM** di DB, **cache permanen di PostgreSQL** per halaman, streaming SSE, 2 mode terjemah (*Ilmiah Modern* & *Tahqiq/Pesantren*) | Generate khusus **user login** (kuota harian + Redis rate limit); pengunjung umum bebas membaca hasil cache tanpa biaya API |
| **4. Ulama + Karya + `wilayah.id`** | CLI sync `https://wilayah.id/api/*.json` ke tabel PostgreSQL lokal (`provinces`, `regencies`, `districts`, `villages`), tabel `ulama_works`, `ulama_sanad`, & indexing penuh (`tsvector`, `pg_trgm`, `arabic_normalized`, indeks A–Z / أ–ي / wilayah / abad / bidang) | **Zero live-fetch** ke `wilayah.id` saat runtime web; semua dropdown & filter pakai SQL JOIN ber-index |
| **5. Enterprise Dynamic RBAC** | `roles` dengan **hierarchy `level` (1–100)**, `admin_menus` (**Parent → Child** tree), `role_menu_permissions` granular (`view/create/update/delete/publish/verify/export`), CRUD User/Role/Menu/Matrix di `/admin`, **audit log** wajib | Single Source of Truth: Sidebar dinamis dari DB **dan** enforcement mutlak di server DAL (`requireMenuPermission`) + anti privilege escalation |

---

## 2. Arsitektur Data & ERD Tambahan (Drizzle PostgreSQL)

Semua tabel baru wajib memakai **index eksplisit** pada FK, slug, status, dan kolom pencarian, serta 100% parameterized via Drizzle ORM.

### A. Dynamic RBAC & Menu Tree (`src/db/schema/rbac.ts`)
- **`roles`**: `id`, `slug` (unique), `name`, `level` (int 1–100, indexed), `description`, `isSystem` (bool), `createdAt`, `updatedAt`.
  - Default seeded roles: `super_admin (100)`, `admin (80)`, `editor (60)`, `pustakawan (55)`, `admin_store (50)`, `kontributor (20)`.
- **`admin_menus`**: `id`, `parentId` (self-FK `admin_menus.id`, nullable, indexed), `slug` (unique), `label`, `icon`, `routePath`, `sortOrder` (int), `isVisible` (bool), `isActive` (bool).
- **`role_menu_permissions`**: `id`, `roleId` (FK `roles.id` cascade), `menuId` (FK `admin_menus.id` cascade), `canView`, `canCreate`, `canUpdate`, `canDelete`, `canPublish`, `canVerify`, `canExport` (boolean flags), unique composite index `(roleId, menuId)`.
- **`users`**: migrasi kolom `roleId` (FK `roles.id`) selaras dengan `roles` (tetap menjaga kompatibilitas sesi Better Auth).

> **Aturan Keamanan Anti Privilege Escalation:**
> Actor dengan `actorRole.level < 100` **tidak boleh** membuat/mengubah/menghapus role dengan `targetRole.level >= actorRole.level`, dan tidak boleh mempromosikan user lain ke level `>= actorRole.level`.

### B. WordPress-Class CMS (`src/db/schema/cms.ts`)
- **`pages`** *(Laman Statis)*: `id`, `slug` (unique), `title`, `bodyJson` (jsonb), `bodyHtml` (sanitized), `status` (`draft|published|archived`), `template` (`default|landing|legal`), `seoTitle`, `seoDescription`, `ogImageKey`, `canonicalUrl`, `noIndex` (bool), `authorId`, `publishedAt`, `createdAt`, `updatedAt`.
- **`tags`** & **`post_tags`**: many-to-many ber-index untuk tagging lintas wacana.
- **`post_revisions`**: `id`, `postId` (FK `posts.id` cascade), `editorId`, `title`, `bodyJson`, `bodyHtml`, `revisionNote`, `createdAt` (index `(postId, createdAt)`).
- **`media_assets`**: `id`, `r2Key` (unique), `url`, `fileName`, `mimeType`, `sizeBytes`, `width`, `height`, `altText`, `uploadedBy`, `createdAt`.
- **`posts`** *(ekspansi)*: tambah `bodyJson` (jsonb Tiptap), `seoTitle`, `seoDescription`, `ogImageKey`, `canonicalUrl`, `scheduledAt`, `isFeatured`.

### C. Maktabah Kitab Online & AI Cache (`src/db/schema/maktabah.ts`)
- **`maktabah_categories`**: `id`, `shamelaCategoryId` (1–40, unique), `nameAr`, `nameId`, `slug`, `coverTheme` (`emerald|maroon|navy|leather|gold`), `sortOrder`.
- **`maktabah_books`**: `id`, `slug` (unique), `shamelaBookId` (unique nullable), `turathBookId` (unique nullable), `categoryId` (FK), `titleAr`, `titleLatin`, `arabicNormalized` (indexed), `authorNameAr`, `authorNameLatin`, `authorUlamaId` (FK nullable ke `ulama`!), `publisherInfo`, `editionInfo`, `totalPages`, `totalVolumes`, `coverImageKey` (nullable — fallback ke Dynamic Book Cover), `syncStatus` (`partial|syncing|complete`), `isCuratedLocal` (bool), `isPublished` (bool), `createdAt`, `updatedAt`.
- **`maktabah_toc`**: `id`, `bookId` (FK cascade), `parentId` (self-FK nullable), `titleAr`, `pageNumber`, `volumeNumber`, `sortOrder` (index `(bookId, sortOrder)`).
- **`maktabah_pages`**: `id`, `bookId` (FK cascade), `pageNumber` (int), `volumeNumber` (int default 1), `shamelaPageId` (bigint/text), `bodyRawAr`, `matanAr` (nullable, hasil parsing/kurasi), `syarahAr` (nullable), `footnotesAr` (dari `field: "footnotes"`), `bodyDiacritizedAr` (nullable — cache harakat lengkap!), `bodyNormalizedAr` (tanpa harakat untuk full-text search), `citationMarkdown`, `isCuratedLocal` (bool), `verifiedBy` (FK `users.id`), `updatedAt`. Unique index `(bookId, volumeNumber, pageNumber)`.
- **`maktabah_translations`**: `id`, `pageId` (FK `maktabah_pages.id` cascade), `style` (`modern_id|tahqiq_pesantren`), `targetLang` (`id`), `translatedText`, `modelUsed`, `promptVersion`, `generatedBy` (FK `users.id`), `isVerified` (bool), `createdAt`. Unique index `(pageId, style, targetLang)`.
- **`maktabah_sync_jobs`**: `id`, `bookId`, `status` (`queued|running|done|failed`), `syncedPages`, `totalPages`, `lastError`, `createdBy`, `createdAt`, `updatedAt`.

### D. Ulama Karya & Indexing (`src/db/schema/ulama.ts` ekspansi)
- **`ulama_works`**: `id`, `ulamaId` (FK `ulama.id` cascade), `titleLatin`, `titleAr`, `arabicNormalized`, `field`, `workType` (`kitab_cetak|manuskrip|risalah|terjemah`), `yearWritten`, `manuscriptId` (FK nullable), `maktabahBookId` (FK nullable), `summary`. Index `(ulamaId)`, `(field)`, `(workType)`.
- **`ulama`** *(ekspansi)*: tambah `arabicNormalized`, `century` (int, mis. `19`, `20`), `searchVector` (GIN index), `isFeatured`.

### E. Pengaturan AI & Sistem Terenkripsi (`src/db/schema/settings.ts`)
- **`ai_provider_configs`**: `id`, `name`, `baseUrl`, `modelName`, `apiKeyEncrypted` (text), `apiKeyIv` (text), `apiKeyAuthTag` (text), `apiKeyMasked` (mis. `sk-...9a4f`), `maxTokensPerReq`, `dailyQuotaPerUser`, `isActive` (bool), `updatedBy`, `updatedAt`.
- **`ai_usage_logs`**: `id`, `userId`, `feature` (`translate|diacritize`), `bookId`, `pageId`, `modelUsed`, `promptTokens`, `completionTokens`, `createdAt` (index `(userId, createdAt)` untuk penegakan kuota harian).

---

## 3. Alur Teknis Maktabah: Read-Through + Smart Prefetch + Harvester

```mermaid
flowchart TD
  U[User Buka /kitab/slug?p=N] --> C1{Ada di DB maktabah_pages?}
  C1 -- Ya (<20ms) --> R[Render Layout Kertas Putih: Matan + Syarah + Hasyiyah]
  C1 -- Belum --> M[Server MCP Client -> shamela_open_many p..p+2 + footnotes]
  M --> S[Parse Matan/Syarah + Normalize Arab + UPSERT ke PostgreSQL]
  S --> R
  R --> PF[Silent Client Prefetch halaman N+1..N+3]
```

- **Kenapa ini terasa 100% milik kita?**
  1. Tidak ada label "diambil dari Shamela" yang mengganggu UX — hanya catatan sitasi akademis elegan (*Rujukan Edisi Cetak*) di footer halaman.
  2. Membuka halaman pertama yang belum ter-cache mengambil **3 halaman sekaligus** (`N, N+1, N+2`) beserta `footnotes`, lalu menyimpannya permanen di PostgreSQL.
  3. Saat user membaca halaman `N`, browser diam-diam memanggil endpoint prefetch ringan untuk `N+3`, sehingga perpindahan halaman berikutnya **0 ms lag**.
  4. Untuk kitab-kitab unggulan pesantren, Admin bisa menjalankan **Sync Kitab Utuh** dari `/admin/maktabah` (bertahap dengan throttle sopan) agar 100% isi + Fihris/TOC sudah siap di database kita sebelum pengunjung pertama datang.
- **Toggle Harakat (Gundul ↔ Berharakat Lengkap):**
  - **Mode Gundul:** Strip Unicode diacritics (`[\u064B-\u065F\u0670\u06D6-\u06ED]`) instan di client/server (nol biaya, nol latensi).
  - **Mode Harakat Lengkap:** Baca `bodyDiacritizedAr` dari PostgreSQL. Bila belum ada:
    - Guest melihat tombol info *"Masuk untuk mengaktifkan tasykil halaman ini"*.
    - User login dapat klik **"Generate Harakat"** → server memanggil AI OpenAI-compatible dengan prompt khusus tasykil nahwu-sharaf (tanpa mengubah satu huruf pun dari teks asli, diverifikasi dengan perbandingan konsonan `stripDiacritics(output) === stripDiacritics(input)`!) → simpan permanen ke `bodyDiacritizedAr`!
    - Pentashih/Pustakawan bisa mengedit & menandai `isCuratedLocal = true`.

---

## 4. Arsitektur Keamanan Pengaturan AI OpenAI-Compatible (Super Admin)
1. **Master Key di Environment Server:** `APP_ENCRYPTION_KEY` (32-byte hex/base64, hanya di `.env` Easypanel — tidak pernah masuk DB atau Git).
2. **Enkripsi AES-256-GCM (`src/lib/crypto.ts`):** Setiap kali Super Admin menyimpan/mengubah API key, server mengenkripsi dengan random 12-byte IV + Auth Tag dan hanya menyimpan ciphertext + `apiKeyMasked`. Key asli **tidak pernah** dikirim ulang ke frontend.
3. **Anti-SSRF pada `baseUrl`:** Validasi ketat Zod + resolver DNS sebelum request: wajib `https://`, blokir loopback (`127.0.0.0/8`, `::1`), link-local (`169.254.0.0/16`), dan private RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
4. **Access Control Mutlak:** Hanya `role.level === 100` (`super_admin`) dengan `twoFactorEnabled === true` yang dapat mengubah konfigurasi AI; setiap aksi tercatat di `audit_logs`.
5. **Anti-Abuse Terjemah & Harakat:** Hanya user login (`requireSession()`), rate limit Redis (mis. 10 req/menit), kuota harian per user di `ai_usage_logs`, dan **cache-first lookup** di `maktabah_translations`.

---

## 5. Arah Kreativitas Visual & Anti-Monotoni UI (Dual-Track Desktop + Mobile PWA)
Agar seluruh platform terasa hidup, khas, modern, dan tidak monoton antar halaman:
- **Portal Publik (Beranda, Wacana, Ulama, Store):** *Warm Heritage Editorial* — Zamrud (`#0C3B2E`), Perkamen (`#F8F3E6`), Emas Antik (`#C29642`), layout asimetris/bento yang bervariasi, micro-transitions halus, header 2 baris di desktop + bottom nav PWA di mobile.
- **Maktabah Reader (`/kitab/[slug]`):** **Atmosfer Buku Cetak Modern (3 Tema Baca: *Kertas Putih `#FFFFFF`*, *Krem Kitab `#FAF5E8`*, *Malam `#121916`*)**:
  - Bingkai halaman halus bernomor juz/halaman Arab-Indo (`ج ١ · ص ٤٢`)
  - **Matan Box** kontras lembut di bagian atas/inline, **Badan Syarah** berjarak lega (`line-height: 2.15`), **Garis Pemisah + Hasyiyah/Footnotes** di bawah
  - **Fihris (Daftar Isi)** slide-over RTL di kanan, **Panel Terjemah AI** split-screen di Desktop / bottom-sheet di Mobile, tombol **Toggle Harakat**, ukuran font (`A-` / `A+`), dan salin sitasi akademis 1 klik!
- **Cover Kitab Generatif:** Tiap kitab punya sampul kaligrafi + bingkai ornamen SVG dengan 5 palet tematik per disiplin ilmu — tampil seperti rak toko buku/perpustakaan modern, bukan daftar teks polos.
- **Admin CMS & Dynamic RBAC (`/admin`):** *Clean Editorial SaaS* — sidebar zamrud collapsible (Desktop slim / Mobile drawer, tanpa bottom-nav publik), page header terpisah dari top bar, matriks RBAC dengan toggle switch bersih, editor Tiptap bebas distraksi.

---

## 6. Rencana Eksekusi Bertahap (Siap Dijalankan Helium High)

Setiap sprint wajib mengikuti **Definition of Done** di [AGENTS.md](../AGENTS.md): Context7 check → TypeScript strict (zero `any`) → anti-N+1 → Vitest unit tests → `tsc --noEmit` + `eslint` + `vitest` + `next build` → Conventional Commits atomik.

### Sprint 5 — Live PostgreSQL, Dynamic RBAC & Menu Manager
- [ ] Tambah skema `src/db/schema/rbac.ts` (`roles` ber-level, `admin_menus` parent/child, `role_menu_permissions`) + migrasi Drizzle + seed awal (`src/db/seed.ts`).
- [ ] Upgrade DAL `src/lib/dal/rbac.ts`: `getUserMenuTree()`, `requireMenuPermission(menuSlug, action)`, dan validasi **anti privilege escalation** (`actorLevel > targetLevel`).
- [ ] Upgrade `/admin` agar sidebar **100% dinamis dari DB** (parent + child collapsible), lengkap dengan halaman CRUD:
  - `/admin/menus` (Parent/Child Menu Manager + urut drag/sortOrder)
  - `/admin/roles` (Role & Level Manager + Matriks Akses Menu & Action)
  - `/admin/users` (Manajemen User, assign role, status aktif, status MFA)
  - `/admin/audit-logs` (Filter log keamanan)
- [ ] Sambungkan `/login` ke **Better Auth live** (`signIn.email` + alur 2FA TOTP real) + proteksi route `/admin/*`.
- [ ] Unit test Vitest: hierarchy level escalation guard, menu tree builder, permission matrix resolver.

### Sprint 6 — WordPress-Class CMS & Tiptap Editor
- [ ] Tambah skema `cms.ts` (`pages`, `tags`, `post_tags`, `post_revisions`, `media_assets`) + perluas `posts`.
- [ ] Pasang & konfigurasi **Tiptap** (cek Context7!) dengan ekstensi: Heading, List, Blockquote, Table, Link, Image (upload R2), Callout, Footnote, dan **Custom Arabic RTL Block (`dir="rtl" lang="ar"`)**.
- [ ] Bangun **R2 Upload Service** (`src/lib/storage/r2.ts`): presigned URL, validasi MIME + **magic bytes** (`pdf`, `jpg`, `png`, `webp`), rename UUID, catat ke `media_assets`.
- [ ] Bangun halaman admin CMS: `/admin/posts` (editor penuh + revision history + schedule publish + SEO tab), `/admin/pages` (laman statis), `/admin/categories`, `/admin/media`.
- [ ] Bangun route publik dinamis `/[slug]` untuk Laman Statis & sambungkan `/wacana` + `/wacana/[slug]` langsung ke PostgreSQL (anti-N+1 JOIN, `generateMetadata` dinamis, `revalidatePath`).
- [ ] Unit test Vitest: magic-bytes validator, Tiptap HTML sanitizer (termasuk RTL & anti-XSS), slug conflict checker.

### Sprint 7 — Ulama Nusantara Lengkap, Karya, Sync `wilayah.id` & Indexing
- [ ] Bangun CLI sync `scripts/sync-wilayah.ts` mengambil seluruh data dari `https://wilayah.id/api/*.json` (Provinsi → Kab/Kota → Kecamatan → Desa) secara bertahap & idempoten ke PostgreSQL lokal.
- [ ] Tambah `ulama_works` + kolom `arabic_normalized`, `century`, dan index GIN `pg_trgm` / `tsvector`.
- [ ] Bangun Route Handler `/api/regions` (ter-cache Redis/HTTP cache) untuk dropdown wilayah bertingkat super cepat.
- [ ] Bangun CRUD `/admin/ulama` (profil, wilayah bertingkat, karya kitab, & relasi sanad guru-murid).
- [ ] Upgrade halaman publik `/ulama`, `/ulama/[slug]`, dan tambah halaman **Indeks Lengkap Ulama & Karya (`/ulama/indeks`)** (indeks alfabetis `A–Z` & `أ–ي`, per provinsi, per abad, per bidang ilmu — semua pakai query agregasi anti-N+1).
- [ ] Unit test Vitest: normalisasi teks Arab (strip harakat & alif/ta marbuthah), region query validator, ulama works mapper.

### Sprint 8 — Maktabah Kitab Online (`mcp.shamela.ws` + `turath.io`) & Reader Kertas Putih
- [ ] Tambah skema `maktabah.ts` (`maktabah_categories`, `maktabah_books`, `maktabah_toc`, `maktabah_pages`, `maktabah_translations`, `maktabah_sync_jobs`).
- [ ] Bangun server-side MCP client (`src/lib/maktabah/mcp-client.ts`) untuk `https://mcp.shamela.ws` dan `https://mcp.turath.io/mcp` (timeout ketat, retry terkontrol, zero exposure ke client).
- [ ] Bangun **Read-Through + Smart Prefetch Service** (`src/lib/maktabah/reader-service.ts`) + **Parser Matan / Syarah / Hasyiyah** + **Strip Harakat Helper**.
- [ ] Bangun **Dynamic Book Cover Generator** (5 tema per 40 kategori) & katalog `/kitab` (rak buku modern, filter kategori 40 disiplin ilmu, pencarian frasa Arab/Latin).
- [ ] Bangun **Maktabah Reader (`/kitab/[slug]`)**: Layout kitab kertas putih modern (3 tema baca: Putih/Krem/Malam), 3 zona (Matan · Syarah · Hasyiyah), Drawer Fihris RTL, Toggle Harakat, kontrol font, & silent prefetch halaman berikutnya.
- [ ] Bangun `/admin/maktabah`: Import kitab dari Shamela/Turath, Background Full-Book Sync monitor, dan editor koreksi/pentashihan halaman lokal (`isCuratedLocal = true`).
- [ ] Unit test Vitest: Arabic diacritics stripper, consonant integrity checker, matan/syarah/footnote parser, cache-hit vs read-through service.

### Sprint 9 — Terjemah AI & Tasykil Aman + E2E Playwright & Audit Keamanan
- [ ] Tambah `src/lib/crypto.ts` (**AES-256-GCM** encrypt/decrypt) + **SSRF URL Guard** (`src/lib/security/ssrf.ts`).
- [ ] Bangun `/admin/settings/ai` (khusus `Super Admin` + MFA): atur OpenAI-Compatible Base URL, Model, API Key (masked), kuota harian, & tombol **Test Koneksi**.
- [ ] Bangun API streaming terjemah & tasykil (`/api/maktabah/translate`, `/api/maktabah/diacritize`): `requireSession()` wajib, Redis rate limit, cek kuota harian, cek cache DB dulu, verifikasi integritas konsonan untuk tasykil, lalu simpan permanen ke PostgreSQL!
- [ ] Integrasikan **Panel Terjemah AI** (Desktop split-screen / Mobile bottom-sheet) & tombol **Generate Harakat** (khusus user login; guest baca cache gratis) di `/kitab/[slug]`.
- [ ] Tulis **Playwright E2E Test Suite** (login + 2FA, dynamic admin sidebar RBAC, editor CMS Tiptap, filter wilayah `wilayah.id`, Maktabah reader + toggle harakat + mobile PWA).
- [ ] Final Security Audit (OWASP Top 10, CSP, IDOR, SSRF, XSS, supply-chain dependency audit) & persiapan deploy **Easypanel**.
