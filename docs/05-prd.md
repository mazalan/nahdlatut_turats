# Product Requirements Document (PRD) — Nahdlatut Turats

| Metadata | Detail |
| --- | --- |
| **Produk** | Platform Digital Nahdlatut Turats (Web + Mobile PWA) |
| **Versi Dokumen** | 2.0 (Phase 2 Expansion Locked) |
| **Tanggal** | 2026-12-20 |
| **Stack** | Next.js App Router + React + TypeScript strict + Tailwind v4 + PostgreSQL + Drizzle + Better Auth + Redis + Cloudflare R2 + Serwist PWA |
| **Infrastruktur** | VPS Self-Hosted (**Easypanel** Docker) + Cloudflare WAF/SSL + R2 |
| **Acuan UI** | `preview/` (18 halaman terverifikasi Desktop `1440px`, Tablet `768px`, Mobile `390px`) |

---

## 1. Visi & Tujuan Produk
Membangun ekosistem digital **tercepat, teraman, dan paling berwibawa** untuk pelestarian, dokumentasi kodikologi, riset sanad, publikasi editorial, dan niaga keilmuan turats Islam Nusantara yang siap diakses pengguna global melalui **Web Desktop maupun Mobile PWA**.

## 2. Target Pengguna (Persona)
1. **Pembaca Umum & Santri:** Membaca artikel/berita/resensi, menelusuri biografi ulama & sanad, membaca kitab digital nyaman di ponsel (PWA).
2. **Peneliti & Filolog:** Menggunakan *Manuscript Viewer* (scan + transkripsi Pegon/Latin/Tahqiq), mencari metadata kodikologi, mengunduh sitasi.
3. **Kontributor Terverifikasi:** Mendaftar, mengirim draf artikel/transkripsi, memantau status kurasi & catatan reviewer.
4. **Tim Internal (Multi-Role RBAC):** Super Admin, Admin, Editor Redaksi, Pustakawan/Kurator, dan Admin Store.

## 3. Functional Requirements (FR)

### A. Publik & Editorial
- **FR-01 Beranda:** Hero zamrud, statistik agregat (di-cache), sorotan manuskrip carousel, pratinjau filter wilayah ulama, inventaris, resensi, dan store.
- **FR-02 Wacana (`artikel`, `berita`, `resensi`, `kajian_sanad`):** Daftar dengan filter kategori, pencarian, pagination, dan **halaman detail artikel** (`/wacana/[slug]`) lengkap dengan daftar isi, kutipan Arab RTL, progress bar baca, dan tombol salin sitasi.
- **FR-03 Agenda & Turats Center:** Layanan konservasi/digitalisasi, alur khidmah, jadwal kajian/workshop, serta pendaftaran peserta dengan validasi & rate limit.
- **FR-04 Profil Tim:** Susunan majelis penasihat, pengurus harian, divisi, dan 3 pilar khidmah.

### B. Direktori Ulama & Jaringan Sanad
- **FR-05 Direktori Ulama Bertingkat:** Filter relasional **Provinsi → Kabupaten/Kota → Kecamatan → Desa/Pesantren** + era/bidang keilmuan (query ber-index, anti N+1, pagination).
- **FR-06 Biografi & Jaringan Sanad:** Halaman profil ulama terstruktur (biografi, garis waktu hayat, karya kitab, diagram relasi guru → ulama → murid).
- **FR-07 Peta Simpul Sanad:** Eksplorasi simpul keilmuan Nusantara–Haramain secara interaktif.

### C. Pustaka Digital & Inventarisasi
- **FR-08 Pustaka Digital:** Katalog naskah/kitab dengan filter aksara (`pegon`, `arab`, `jawi`), jenis koleksi, dan level akses (`public`/`researcher`).
- **FR-09 Manuscript Viewer (Scholar Edition):** Split-screen di Desktop (scan + transkripsi/transliterasi/terjemah/tahqiq) dan **tab mode** di Mobile PWA, dilengkapi zoom, navigasi halaman, & bookmark offline.
- **FR-10 Inventarisasi & Kodikologi:** Katalog metadata fisik lengkap (kode unik `NT-xxx`, bahan, ukuran, tinta, kolofon, kondisi, lokasi simpan, status verifikasi).

### D. Komunitas, Store & Auth
- **FR-11 Pendaftaran & Portal Kontributor:** Wizard multi-step dengan upload sampel file aman (R2 presigned, cek MIME + magic bytes, rename UUID) dan dashboard progres kontribusi.
- **FR-12 Turats Store:** Katalog buku/kitab, detail produk + varian harga, keranjang, checkout order, dan status pembayaran/pengiriman.
- **FR-13 Autentikasi, Multi-Level RBAC & 2FA:** Login aman, **TOTP 2FA wajib untuk Admin/Editor**, 6 role berjenjang yang diverifikasi di **server-side DAL**.
- **FR-14 Admin Dashboard (Toggle Sidebar):** Sidebar collapsible (Desktop slim / Mobile drawer, **tanpa** bottom-nav publik), heading halaman terpisah dari navbar, manajemen user/RBAC, konten, inventaris, order, dan **audit log**.

## 4. Non-Functional Requirements (NFR)
| Aspek | Target / Standar Wajib |
| --- | --- |
| **Performa Web** | LCP < 2.5s, CLS < 0.1, INP < 200ms; RSC default, `next/image`, `next/font`, Redis caching |
| **Database** | Zero N+1 query, 100% parameterized (Drizzle), index pada FK/slug/wilayah/status, pagination wajib |
| **SEO & Indeksasi** | `generateMetadata` dinamis, Open Graph, JSON-LD, `sitemap.ts`, `robots.ts`, canonical URL, semantic HTML |
| **Aksesibilitas & Mobile** | Kontras WCAG AA, target sentuh ≥ 44×44px, `lang="ar" dir="rtl"` pada teks Arab, installable PWA (Serwist) |
| **Keamanan** | OWASP Top 10, DAL `server-only`, anti-IDOR, Zod allow-list, sanitasi XSS + CSP, R2 upload hardening, Redis rate limit, MFA admin, audit log |
| **Kualitas Kode** | TypeScript `strict` + `noUncheckedIndexedAccess`, zero `any`, clean modular architecture |
| **Testing** | Unit test (**Vitest**) untuk logika/RBAC/Zod/sanitizer + E2E (**Playwright**) untuk alur kritis |
| **Git & Rilis** | Conventional Commits atomik per fitur/perbaikan, zero secret di git, CI check `typecheck + lint + test + build` |

## 5. Kriteria Selesai (Definition of Done)
Setiap fitur dianggap **selesai** hanya jika:
1. Kode bersih, bertipe strict tanpa `any`, dan tidak ada N+1 query.
2. Otorisasi server-side & validasi Zod terpasang (bila menyentuh data/mutasi).
3. Metadata SEO & responsivitas Desktop/Tablet/Mobile PWA terverifikasi.
4. Unit test relevan ditulis & lulus (`vitest`).
5. `typecheck`, `lint`, `build`, dan cek visual lulus.
6. Di-commit ke Git dengan pesan Conventional Commit yang rapi.

## 6. Ekspansi Fase 2 (Sprint 5 – Sprint 9 — Terkunci)
Detail implementasi lengkap berada di [docs/06-phase2-master-plan.md](06-phase2-master-plan.md):
- **FR-15 WordPress-Class CMS & Tiptap Editor:** CRUD Artikel/Berita/Resensi/Laman Statis (`/[slug]`), Kategori/Tag hierarkis, Media Library R2, Revision History, Schedule Publish, SEO per-halaman, dan Tiptap Editor (termasuk blok Arab RTL & footnotes).
- **FR-16 Maktabah Kitab Online (Shamela + Turath → Local DB Ownership):** Hybrid Read-Through + Smart Prefetch (`N..N+3`) + Background Harvester ke PostgreSQL lokal, Cover Kitab Generatif per 40 kategori, Layout Kitab Kertas Putih Modern (Matan · Syarah · Hasyiyah/Footnotes, 3 tema baca: Putih/Krem/Malam), & Toggle Harakat (Gundul instan vs Berharakat cache + pentashihan).
- **FR-17 Terjemah AI & Tasykil (OpenAI-Compatible Aman):** Pengaturan API Key oleh Super Admin (terenkripsi AES-256-GCM + anti-SSRF), generate khusus **user login** dengan rate limit & kuota harian, hasil tersimpan permanen di PostgreSQL sehingga pengunjung umum dapat membaca gratis & instan.
- **FR-18 Ulama, Karya, Indexing & `wilayah.id`:** Sync penuh `https://wilayah.id/api/*.json` ke PostgreSQL lokal, tabel `ulama_works`, indeks alfabetis (`A–Z` & `أ–ي`), wilayah, abad, bidang ilmu, dan pencarian full-text Latin+Arab.
- **FR-19 Enterprise Dynamic RBAC Dashboard:** `roles` dengan hierarchy `level` (anti privilege escalation), `admin_menus` Parent → Child dinamis, `role_menu_permissions` granular (`view/create/update/delete/publish/verify/export`), dan audit log menyeluruh.

## 7. Ekspansi Fase 3 (Sprint 11 – Sprint 13 — Terkunci)
Detail implementasi lengkap berada di [docs/08-phase3-digitization-and-maktabah-plan.md](08-phase3-digitization-and-maktabah-plan.md):
- **FR-20 Katalog Maktabah Penuh (~8.609 Kitab), Redesign `/kitab` & Info Kitab Premium:** Indexer metadata penuh ~8.609 kitab + `bookInfoAr` utuh, pagination server-side, sidebar 7 Rumpun × 40 Kategori rapi, kartu RTL anti-duplikasi dengan keterbacaan nama pengarang tinggi, shimmer skeleton loading, serta halaman `بِطَاقَةُ الْكِتَابِ` terstruktur dengan navigasi jilid.
- **FR-21 Smart Structural Typesetter Reader:** Deteksi & penghiasan otomatis Judul Bab Utama (kartus ornamen SVG *Zukhruf*), Sub-Bab, halaman pembuka bab terpusat, ayat `﴿...﴾`, penebalan otomatis Matan *Mamzuj* `(...)`, serta salin teks halaman 1 klik.
- **FR-22 Studio Digitalisasi Kitab (`/admin/digitize` — Khidmah Turats):** Upload PDF multi-halaman (render ringan di browser via `pdfjs-dist` → WebP ke R2) & batch scan gambar, antrean konversi AI Vision OpenAI-Compatible terstruktur (`heading`, `matan`, `syarah`, `footnotes`, `uncertainWords`), workspace pentashihan *split-screen* (viewer scan zoom/pan/rotasi/kontras vs editor RTL), dan 1-klik terbit ke Maktabah `/kitab`.

## 8. Ekspansi Fase 4 (Sprint 14 – Sprint 17 — Terkunci)
Detail arsitektur, ERD penuh (41 tabel across 8 domain), & spesifikasi berada di [docs/09-phase4-admin-auth-ui-plan.md](09-phase4-admin-auth-ui-plan.md):
- **FR-23 Sistem UI Enterprise, Dark Mode, Motion & Halaman Referensi (`/showcase`):** Tema 3-mode (*Terang Parchment* default, *Gelap Emerald-Obsidian*, *Ikuti Sistem*) via `next-themes` + Tailwind v4, komponen A11y (`ConfirmDialog`, `Modal`, `Drawer`, `DataTable` TanStack, `CommandPalette` `⌘K`, `Sonner` Toast, `Motion` micro-interactions, `Recharts`), serta halaman living reference `/showcase` (`robots: noindex`).
- **FR-24 Enforcement Auth Admin, First-Run Setup & MFA/2FA QR:** Menutup bypass preview pada `/admin/*` dengan `src/proxy.ts` + server layout guard + `requireMenuPermission(..., 'view')` per rute, anti open-redirect di `/login?next=...`, `/setup` sekali pakai + CLI `bun run auth:create-admin`, dan `/admin/profile` untuk aktivasi MFA/2FA TOTP via QR Code lokal.
- **FR-25 Admin Shell v3 & Executive Analytics Dashboard:** Topbar `⌘K` aktif, breadcrumb dinamis, grafik `Recharts` + KPI riil lintas modul, serta migrasi seluruh CRUD eksisting ke `DataTable` + `ConfirmDialog` + `Sonner` (nol `window.confirm`).
- **FR-26 Kelengkapan 7 Modul Admin Baru (Migrasi `0009`):** CRUD penuh + konfirmasi + audit log untuk `/admin/inventaris` (Manuskrip), `/admin/store` (Produk), `/admin/orders` (Pesanan & Resi), `/admin/contributors` (Approval Kontributor), `/admin/agenda` (Turats Center), `/admin/categories` (Kategori & Tag), dan `/admin/team` (Profil Tim), diikuti sinkronisasi Dark Mode pada seluruh halaman publik.

## 9. Batasan Pasca-Phase 4
- Payment gateway & ongkir otomatis penuh, Meilisearch untuk skala jutaan halaman, dan notifikasi push lanjutan.
