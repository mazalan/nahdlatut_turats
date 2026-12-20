# Phase 5 Master Plan — Turats CMS Pro, Visual Page Builder, Author Dossier & Ultra Catalog Sync

Dokumen ini mengunci arsitektur dan rencana eksekusi **Sprint 18–20** untuk mentransformasi ekosistem editorial Nahdlatut Turats menjadi CMS profesional setara WordPress Gutenberg Pro + Visual Page Builder, melengkapi profil penulis, Sticky TOC, serta menuntaskan katalog Maktabah ~8.609 kitab.

---

## Ringkasan Keputusan Arsitektur (Terkunci 2026-12-20)

1. **Ultra Catalog Sync (`scripts/sync-maktabah-catalog.ts --ultra`):**
   - Menembus batas `limit: 50` global API Turath dengan menyisir per-kategori (`categoryId` 40 disiplin × 28 huruf Arab + prefiks `ال`) serta pola judul klasik (`شرح الـ`, `حاشية الـ`, `مختصر الـ`, `فتاوى`, `ديوان`, `مسند`, `الرسالة`).
2. **Sticky Daftar Isi & Profil Penulis (`/wacana/[slug]` & `/penulis/[slug]`):**
   - Ekstraksi heading `H2` & `H3` otomatis dari HTML Tiptap maupun artikel seed dengan injeksi `id` aman + `IntersectionObserver` scrollspy + mobile floating TOC drawer.
   - Halaman **Author Dossier** `/penulis/[slug]` (hero banner editorial, badge terverifikasi, afiliasi, bidang kepakaran, tautan akademik/sosial, statistik kontribusi real-time, filter karya, JSON-LD `Person`) + form edit profil mandiri di `/admin/profile`.
3. **Smart Image Uploader, Cropper & Two-Layer Compression Pipeline:**
   - **Client Layer:** `react-easy-crop` (preset rasio `16:9`, `4:3`, `1:1`, `Bebas`, zoom & rotasi) + `browser-image-compression` (Web Worker pre-compress).
   - **Server Layer (`POST /api/media/upload`):** cek RBAC + verifikasi **magic bytes** ketat + `sharp` (hapus seluruh metadata EXIF/GPS, encode WebP q84 hemat 70–85% tanpa penurunan ketajaman visual, generate `blurDataURL` 16px LQIP).
   - **Adaptive Storage:** otomatis ke **Cloudflare R2** bila env R2 aktif; fallback aman ke penyimpanan lokal (`storage/uploads/media/` disajikan via `/api/media/file/[...key]` dengan guard path-traversal + cache immutable) saat development lokal.
   - **Integrated Media Picker Modal:** tab *Upload & Crop Baru* dan *Pustaka Media* langsung dari Editor & Cover Headline.
4. **Turats Block Studio Pro (Tiptap v3) & 3-Panel Gutenberg Workspace (`/admin/posts`):**
   - **Drag-and-Drop Block Handle (`⠿` + `+`)** via `@tiptap/extension-drag-handle-react`.
   - **Slash Command Menu (`/`)** via `@tiptap/suggestion` + **Floating Bubble Menu** via `@tiptap/extension-bubble-menu`.
   - **Tipografi & Blok Lengkap:** H1–H6, warna teks, stabilo highlight, sub/superscript, alignment, checklist, code block (`lowlight`), tabel interaktif, embed YouTube (`youtube-nocookie.com`), gambar ber-caption & ukuran, galeri grid, multi-kolom 2–3, catatan kaki ilmiah, garis ornamen Zukhruf, serta 4 blok eksklusif Turats (**Arab/Pegon RTL + sumber kitab**, **Callout Tahqiq 4 varian**, **Embed Kartu Kitab Maktabah**, **Embed Kartu Ulama Nusantara**).
   - **Taksonomi Fleksibel:** kategori hierarkis (*parent → child*), warna/ikon, **multi-kategori** (`post_categories`), tombol **`+ Kategori Baru` inline** langsung di sidebar editor, serta **Format Postingan** (`artikel`, `berita`, `resensi`, `kajian_sanad`, `biografi`, `opini`, `galeri`) dengan metadata terstruktur (infobox resensi kitab + rating bintang otomatis).
   - **Workspace 3-Panel:** Outline live + inserter kiri, kanvas fokus/fullscreen + split live preview + autosave tengah, inspector kanan (Postingan, live Google SERP + OG Card SEO preview, Revisi).
5. **Dual-Mode Laman Statis dengan Visual Page Builder (`@measured/puck`) di `/admin/pages`:**
   - Setiap laman dapat memilih **Mode Editorial (Tiptap Pro)** atau **Mode Visual Builder (Puck)** dengan komponen asli Nahdlatut Turats (Hero, Stats, Feature Grid, Kitab Spotlight, Quote Arab, FAQ Accordion, CTA Banner, Rich Text), disimpan sebagai JSON di `pages.body_json` dan dirender aman pada `/[slug]`.

---

## Roadmap Eksekusi

### Sprint 18 — Ultra Sync, Migrasi `0010`, Sticky TOC & Author Dossier
- Upgrade `scripts/sync-maktabah-catalog.ts` (`--ultra`, script `maktabah:sync-catalog-ultra`).
- Schema & Migrasi `drizzle/0010_cms_pro_and_author_profiles.sql`:
  - `users`: `username` (unique), `bio`, `title_role`, `institution`, `avatar_key`, `expertise` (jsonb), `social_links` (jsonb), `is_verified_author`.
  - `categories`: `parent_id` (self-FK), `color`, `icon`, `sort_order`.
  - `posts`: `post_format`, `format_meta` (jsonb).
  - `post_categories`: junction table multi-kategori `(post_id, category_id, is_primary)`.
  - `pages`: `editor_mode` (`'editorial' | 'visual'`).
  - `media_assets`: `blur_data_url`, `original_bytes`, `storage_driver`.
- `src/lib/editorial/toc.ts`: auto-extract `H2`/`H3` & inject stable slug `id` pada HTML.
- `StickyArticleToc.tsx`: Sticky rail + `IntersectionObserver` scrollspy + mobile floating TOC drawer.
- `/penulis/[slug]` + `src/lib/dal/authors.ts` + edit profil publik di `/admin/profile`.

### Sprint 19 — Smart Image Pipeline + Tiptap v3 Pro Block Studio + Renovasi `/admin/posts`
- Verifikasi dokumentasi via Context7 & instalasi dependensi baru.
- `src/lib/media/image-pipeline.ts`, `POST /api/media/upload`, `GET /api/media/list`, `GET /api/media/file/[...key]`, dan `ImageCropUploaderModal.tsx`.
- Ekstensi Tiptap v3 Pro + NodeViews + Slash Menu + Bubble Menu + Drag Handle + `sanitizeRichText` allow-list ketat.
- `PostEditorClient.tsx` 3-panel Gutenberg Pro + Quick-Create Kategori Inline + Multi-Kategori + Live SERP/OG Preview + Split Live Preview + Autosave.
- `GET /api/admin/embed-search?type=kitab|ulama&q=` untuk embed kartu langsung dari editor.

### Sprint 20 — Puck Visual Page Builder (`/admin/pages`), Public Block Renderers & Full QA
- `src/lib/puck/config.tsx`: katalog blok visual Nahdlatut Turats + `PuckPageEditorClient.tsx` & `PuckPageRenderer.tsx`.
- Update `PageEditorClient.tsx` & `/[slug]/page.tsx` mendukung Dual Mode (`editorial` | `visual`).
- Upgrade `globals.css` & `/wacana/[slug]` untuk semua blok Pro (multi-kolom, galeri, embed kitab/ulama, infobox resensi, footnote, ornamen zukhruf, YouTube nocookie) dalam Light & Dark mode.
- Unit test komprehensif (`tests/unit/cms-pro.test.ts`) + verifikasi penuh `tsc`, `eslint`, `vitest`, `next build --webpack`.
