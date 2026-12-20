# Phase 4 Master Plan — Enterprise Admin Suite, Strict Auth/MFA, Dark Mode & Living UI Showcase (Sprint 14 – Sprint 17)

> **Tujuan Dokumen:** Blueprint arsitektur, ERD penuh (41 tabel across 8 domain), sistem tema Light/Dark, standar UI/Motion, dan spesifikasi implementasi **Sprint 14 – Sprint 17** agar seluruh modul Admin dan Frontend **Nahdlatut Turats** mencapai kualitas *enterprise-grade* — responsif penuh, tidak monoton, aman di level produksi, dan siap dieksekusi bertahap oleh agen eksekutor.

---

## 1. Enterprise Entity-Relationship Diagram (ERD Lengkap — 41 Tabel · 8 Domain)

Seluruh skema tersimpan di `src/db/schema/` dan dikelola penuh oleh **Drizzle ORM + PostgreSQL**. Migrasi **`0009_admin_enterprise_modules.sql`** akan melengkapi kolom operasional yang masih kurang pada tabel `orders`, `products`, `events`, `team_members`, `contributor_applications`, dan `categories` tanpa memutus data eksisting.

### A. Domain 1: Identity, Auth, MFA/2FA & Dynamic RBAC (9 Tabel)
```mermaid
erDiagram
    ROLES ||--o{ USERS : "role_id"
    ROLES ||--o{ ROLE_MENU_PERMISSIONS : "has"
    ADMIN_MENUS ||--o{ ADMIN_MENUS : "parent_id (self-FK)"
    ADMIN_MENUS ||--o{ ROLE_MENU_PERMISSIONS : "governed_by"
    USERS ||--o{ SESSIONS : "owns"
    USERS ||--o{ ACCOUNTS : "oauth_or_cred"
    USERS ||--o{ TWO_FACTOR : "totp_mfa"
    USERS ||--o{ AUDIT_LOGS : "actor_id"

    ROLES {
        text id PK
        text slug UK
        text name
        int level "1..100 anti-escalation"
        text description
        boolean is_system
    }
    ADMIN_MENUS {
        text id PK
        text parent_id FK
        text slug UK
        text label
        text icon
        text route_path
        int sort_order
        boolean is_visible
        boolean is_active
    }
    ROLE_MENU_PERMISSIONS {
        text id PK
        text role_id FK
        text menu_id FK
        boolean can_view
        boolean can_create
        boolean can_update
        boolean can_delete
        boolean can_publish
        boolean can_verify
        boolean can_export
    }
    USERS {
        text id PK
        text name
        text email UK
        text role "enum"
        text role_id FK
        boolean two_factor_enabled
        boolean is_active
    }
    SESSIONS {
        text id PK
        text user_id FK
        text token UK
        timestamptz expires_at
        text ip_address
        text user_agent
    }
    ACCOUNTS {
        text id PK
        text user_id FK
        text provider_id
        text password
    }
    TWO_FACTOR {
        text id PK
        text user_id FK
        text secret
        text backup_codes
        boolean verified
        int failed_verification_count
        timestamptz locked_until
    }
    VERIFICATIONS {
        text id PK
        text identifier
        text value
        timestamptz expires_at
    }
    AUDIT_LOGS {
        text id PK
        text actor_id FK
        text action
        text target_type
        text target_id
        text metadata
        text ip_address
        timestamptz created_at
    }
```

### B. Domain 2 & 3: CMS Editorial, Ulama Nusantara, Sanad & Wilayah Lokal (14 Tabel)
```mermaid
erDiagram
    CATEGORIES ||--o{ POSTS : "category_id"
    USERS ||--o{ POSTS : "author_id / reviewer_id"
    POSTS ||--o{ POST_TAGS : "tagged"
    TAGS ||--o{ POST_TAGS : "tag_id"
    POSTS ||--o{ POST_REVISIONS : "history"
    USERS ||--o{ PAGES : "author_id"
    USERS ||--o{ MEDIA_ASSETS : "uploaded_by"

    PROVINCES ||--o{ REGENCIES : "province_id"
    REGENCIES ||--o{ DISTRICTS : "regency_id"
    DISTRICTS ||--o{ VILLAGES : "district_id"

    PROVINCES ||--o{ ULAMA : "province_id"
    REGENCIES ||--o{ ULAMA : "regency_id"
    DISTRICTS ||--o{ ULAMA : "district_id"
    VILLAGES ||--o{ ULAMA : "village_id"
    ULAMA ||--o{ ULAMA_WORKS : "authored"
    ULAMA ||--o{ ULAMA_SANAD : "teacher_ulama_id"
    ULAMA ||--o{ ULAMA_SANAD : "student_ulama_id"

    CATEGORIES {
        text id PK
        text slug UK
        text name
        text type "artikel|berita|resensi|kajian_sanad"
        text description "NEW 0009"
    }
    POSTS {
        text id PK
        text slug UK
        text category_id FK
        text author_id FK
        text reviewer_id FK
        text title
        text status "draft|review|revision|scheduled|published"
        boolean is_featured
        timestamptz published_at
    }
    PAGES {
        text id PK
        text slug UK
        text title
        text template "default|landing|legal"
        text status "draft|published|archived"
    }
    ULAMA {
        text id PK
        text slug UK
        text full_name
        text arabic_name
        int century
        text province_id FK
        text regency_id FK
        text district_id FK
        text village_id FK
        boolean is_featured
    }
    ULAMA_WORKS {
        text id PK
        text ulama_id FK
        text title_latin
        text title_ar
        text field
        text work_type
    }
```

### C. Domain 4, 5 & 6: Maktabah 8.6k, Studio Digitalisasi & Inventaris Manuskrip (10 Tabel)
```mermaid
erDiagram
    MAKTABAH_CATEGORIES ||--o{ MAKTABAH_BOOKS : "category_id"
    ULAMA ||--o{ MAKTABAH_BOOKS : "author_ulama_id"
    MAKTABAH_BOOKS ||--o{ MAKTABAH_TOC : "book_id"
    MAKTABAH_BOOKS ||--o{ MAKTABAH_PAGES : "book_id"
    MAKTABAH_BOOKS ||--o{ MAKTABAH_SYNC_JOBS : "book_id"
    MAKTABAH_PAGES ||--o{ MAKTABAH_TRANSLATIONS : "page_id"

    MAKTABAH_CATEGORIES ||--o{ DIGITIZATION_PROJECTS : "category_id"
    MAKTABAH_BOOKS ||--o| DIGITIZATION_PROJECTS : "published_book_id"
    DIGITIZATION_PROJECTS ||--o{ DIGITIZATION_PAGES : "project_id"

    ULAMA ||--o{ MANUSCRIPTS : "author_ulama_id"
    MANUSCRIPTS ||--o{ MANUSCRIPT_PAGES : "manuscript_id"

    MAKTABAH_BOOKS {
        text id PK
        text slug UK
        int shamela_book_id UK
        int turath_book_id UK
        int turath_author_id
        text category_id FK
        text title_ar
        text book_info_ar
        int total_pages
        boolean is_curated_local
    }
    DIGITIZATION_PROJECTS {
        text id PK
        text title_ar
        text title_latin
        text script_type "arab|pegon|jawi"
        text status "draft|processing|reviewing|published"
        int total_pages
        int processed_pages
        int reviewed_pages
        text published_book_id FK
    }
    MANUSCRIPTS {
        text id PK
        text inventory_code UK
        text slug UK
        text title
        text author_ulama_id FK
        text script_type "pegon|arab|jawi|carakan"
        text status "pending|verified|restoration|digital"
        text access_level "public|researcher"
    }
```

### D. Domain 7 & 8: Komunitas, Turats Center, Store Niaga & AI Telemetry (8 Tabel)
```mermaid
erDiagram
    USERS ||--o{ CONTRIBUTOR_APPLICATIONS : "user_id / reviewed_by"
    USERS ||--o{ ORDERS : "user_id"
    ORDERS ||--o{ ORDER_ITEMS : "order_id"
    PRODUCTS ||--o{ ORDER_ITEMS : "product_id"
    USERS ||--o{ AI_PROVIDER_CONFIGS : "updated_by"
    USERS ||--o{ AI_USAGE_LOGS : "user_id"

    CONTRIBUTOR_APPLICATIONS {
        text id PK
        text user_id FK
        text full_name
        text email
        text phone "NEW 0009"
        text status "pending|review|approved|rejected"
        text reviewer_note
        text reviewed_by FK "NEW 0009"
        timestamptz reviewed_at "NEW 0009"
    }
    EVENTS {
        text id PK
        text slug UK
        text title
        text type "webinar|workshop|festival"
        timestamptz start_at
        timestamptz end_at "NEW 0009"
        text description "NEW 0009"
        text speaker_names "NEW 0009"
        text location
        int quota
        int registered_count "NEW 0009"
        boolean is_open
    }
    TEAM_MEMBERS {
        text id PK
        text name
        text role_title
        text division
        text bio "NEW 0009"
        text email "NEW 0009"
        boolean is_active "NEW 0009"
        int sort_order
    }
    PRODUCTS {
        text id PK
        text slug UK
        text title
        text category
        text description "NEW 0009"
        text isbn "NEW 0009"
        int price
        int stock
        int weight_grams "NEW 0009"
        boolean is_published "NEW 0009"
        jsonb variants
    }
    ORDERS {
        text id PK
        text order_code UK
        text user_id FK
        text customer_name
        text customer_email
        text customer_phone "NEW 0009"
        text shipping_address "NEW 0009"
        text courier_name "NEW 0009"
        text tracking_number "NEW 0009"
        text notes "NEW 0009"
        int total_amount
        text payment_status "unpaid|paid|refunded"
        text shipping_status "pending|packed|shipped|delivered"
    }
    AI_PROVIDER_CONFIGS {
        text id PK
        text base_url
        text model_name
        text vision_model_name
        text api_key_encrypted
    }
    AI_USAGE_LOGS {
        text id PK
        text user_id FK
        text feature "translate|diacritize|ocr"
        text model_used
        int prompt_tokens
        int completion_tokens
    }
```

---

## 2. Arsitektur Tema (Light Parchment ↔ Dark Emerald-Obsidian) & Stack Frontend

### A. Filosofi Warna Nyaman di Mata (Anti-Hitam Pekat & Anti-Silau)
Menggunakan **`next-themes`** (`attribute="class"`, `defaultTheme="light"`, `enableSystem`) + Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));`:
- **Mode Terang (Default — *Parchment & Deep Emerald*):**
  - Canvas `#f8f3e6`, Surface `#fdfbf6` / `#ffffff`, Border `#e2d5b8`, Teks `#16211d`, Aksen Zamrud `#0c3b2e`, Emas Antik `#c29642`.
- **Mode Gelap (*Emerald Obsidian* — hangat, rendah kelelahan mata, kontras WCAG AA):**
  - Canvas `#0a1210` (Deep Obsidian Emerald), Surface `#101c18`, Elevated `#162621`, Border `#243931`, Teks Utama `#ece6d8` (Warm Ivory), Teks Sekunder `#9db0a7`, Aksen Emas `#e0be73`, Zamrud Terang `#2ea07d`.
- Semua komponen memakai **semantic CSS variables** (`--surface-canvas`, `--surface-card`, `--surface-elevated`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent-primary`, `--accent-gold`) agar 100% halaman Publik & Admin otomatis rapi di kedua tema tanpa menulis puluhan override warna manual.

### B. Stack Library Frontend Terkurasi (Wajib Cek Context7 Sebelum Instalasi)
| Paket | Peran | Catatan Performa |
| --- | --- | --- |
| `next-themes` | Light / Dark / System mode bebas FOUC | ~2 KB, `suppressHydrationWarning` di `<html>` |
| `motion` | Spring micro-interactions, tab layoutId, drawer/modal transitions, staggered reveal | Import dari `motion/react`, bungkus `<MotionConfig reducedMotion="user">` |
| `@tanstack/react-table` | Enterprise DataTable (sorting, filtering, pagination, bulk selection, CSV export) | Headless, 0 CSS bloat |
| `@radix-ui/react-alert-dialog` | **ConfirmDialog** profesional (hapus, terbitkan, suspend, reset) | Fokus trap + keyboard ESC/Tab A11y |
| `@radix-ui/react-dialog` | Modal & Slide-Over Drawer A11y | Fokus trap + backdrop blur |
| `@radix-ui/react-dropdown-menu` | Menu aksi baris tabel (`⋮`), profil user, switcher tema | Keyboard arrow nav |
| `@radix-ui/react-tabs` | Tab terstruktur untuk form kompleks & showcase | A11y ARIA tabs |
| `sonner` | Toast notification stackable (`toast.success`, `toast.error`, `toast.promise`) | Menggantikan banner status statis yang membuat layout melompat |
| `cmdk` | **Command Palette (`⌘K` / `Ctrl+K`)** di Admin & Publik | Navigasi instan lintas 25+ rute & aksi |
| `recharts` | Grafik analitik Dashboard Admin (Area, Bar, Donut) | Dynamic import (`ssr: false`) agar bundle awal tetap ringan |
| `qrcode` + `@types/qrcode` | Generate QR Code TOTP 2FA nyata di `/admin/profile` | Server/client SVG data URL tanpa kirim secret ke pihak ketiga |

---

## 3. Rincian Eksekusi Bertahap (Sprint 14 – Sprint 17)

### Sprint 14 — Fondasi Design System, Dark Mode, Motion & Halaman Referensi (`/showcase`)
1. **Instalasi & Context7 Verification:**
   - Cek dokumentasi terbaru via Context7 untuk `next-themes`, `motion`, `@tanstack/react-table`, `sonner`, `cmdk`, `recharts`, `@radix-ui/*`.
   - Pasang paket via `bun add`.
2. **Arsitektur Theme & Providers (`src/app/globals.css`, `src/components/providers/ThemeProvider.tsx`, `src/app/layout.tsx`):**
   - Tambah `@custom-variant dark (&:where(.dark, .dark *));` dan token semantik `:root` + `.dark`.
   - Pasang `<ThemeProvider>`, `<MotionConfig reducedMotion="user">`, dan `<Toaster richColors position="top-right" />` di root layout.
   - Tambah **`ThemeToggle`** (Light / Dark / System) di `SiteHeader.tsx` & `AdminShellClient.tsx`.
3. **Enterprise UI Kit (`src/components/ui/`):**
   - `Button.tsx` (varian `primary`, `gold`, `secondary`, `ghost`, `danger`, `outline`, loading spinner).
   - `Badge.tsx` (status pills semantik: emerald, gold, sky, amber, rose, neutral).
   - `ConfirmDialog.tsx` (berbasis `@radix-ui/react-alert-dialog` — mendukung varian `danger | warning | info`, teks konfirmasi opsional `type-to-confirm` untuk aksi kritikal seperti hapus role/user, & state loading async).
   - `Modal.tsx` & `Drawer.tsx` (berbasis `@radix-ui/react-dialog` + animasi halus).
   - `DataTable.tsx` (berbasis `@tanstack/react-table` — search box, filter chips, multi-column sort, checkbox bulk select + bulk action bar, page size switcher, pagination, export CSV client-side, empty state, & shimmer table skeleton).
   - `CommandPalette.tsx` (berbasis `cmdk`, pintasan `⌘K` / `Ctrl+K`, pencarian cepat menu Admin, halaman Publik, & aksi buat baru).
   - `MotionPrimitives.tsx` (`FadeInUp`, `StaggerList`, `AnimatedCounter`, `InteractiveCard`, `AnimatedTabs`).
   - `EmptyState.tsx`, `StatCard.tsx`, `FormField.tsx`.
4. **Halaman Referensi Komponen & Layout Lengkap (`/showcase`, `robots: noindex`):**
   - Dibuat di `src/app/showcase/page.tsx` + `src/components/features/showcase/DesignShowcaseClient.tsx`.
   - Berisi **8 tab/seksi interaktif hidup** yang dapat diuji langsung Bos di Light & Dark mode serta Desktop/Mobile:
     1. *Color Tokens, Surfaces & Typography* (termasuk skala Arab *Amiri RTL* + *Zukhruf*).
     2. *Buttons, Badges, Steppers, Tabs & Accordions*.
     3. *Dialogs, Confirm Modal (uji langsung!), Slide-over Drawer & Sonner Toasts*.
     4. *Enterprise TanStack DataTable* (sort, filter, bulk select, export CSV).
     5. *Command Palette (`⌘K`) & Form Controls* (input Arab RTL, tags chip, switch, dropzone, select wilayah).
     6. *Analytics Charts Playground* (`Recharts` Area/Bar/Donut adaptif Light/Dark).
     7. *Motion & Micro-Interactions* (spring cards, animated KPI counter, layout tabs, hover glow).
     8. *Referensi Variasi Layout Halaman* (mini-preview interaktif: 3 variasi Hero Publik, 2 variasi Admin Dashboard, Split-Screen Studio, & Kartu Kitab/Ulama/Produk).
   - Unit test `tests/unit/ui-system.test.ts` (CSV escaping anti-formula injection, theme/confirm helpers).

---

### Sprint 15 — Hardening Auth, First-Run Setup, MFA/2FA QR & Strict RBAC
1. **Tutup Total Celah Auth Bypass (`src/app/admin/layout.tsx` & `src/proxy.ts`):**
   - Hapus total fallback `'Super Admin (Preview)'`! Jika `ctx === null`, langsung `redirect('/login?next=...')`.
   - Buat **`src/proxy.ts`** (Next.js 16 convention) untuk pengecekan cepat cookie sesi Better Auth pada `/admin/:path*` (redirect ringan ke `/login?next=<encodedPath>`) sebagai *defense-in-depth* di depan verifikasi DAL penuh di server layout & setiap Server Action.
   - Tambah helper `sanitizeNextPath(raw)` di `src/lib/security/redirect.ts` (hanya izinkan path relatif `/admin...` atau `/kontributor...`, blokir `//evil.com` & `https://` — anti Open Redirect!).
   - Terapkan `requireMenuPermission(menuSlug, 'view')` di **setiap halaman `/admin/*`** agar pengguna tanpa hak akses tidak bisa mengakses URL langsung (menampilkan halaman *403 Akses Terbatas* yang rapi, bukan crash!).
2. **Bootstrap Super Admin Pertama yang Aman:**
   - **Halaman `/setup`** (`src/app/setup/page.tsx` + Server Action): hanya aktif jika `SELECT count(*) FROM users === 0`. Begitu Super Admin pertama terdaftar, `/setup` otomatis mengembalikan `notFound()` (404 permanen!) dan memicu `audit_logs` (`auth.initial_super_admin_created`).
   - **CLI `scripts/create-super-admin.ts`** (`bun run auth:create-admin`): membuat/mempromosikan akun Super Admin di VPS secara interaktif atau lewat argumen env/CLI memakai API hash password Better Auth yang sama persis.
3. **Halaman Profil & Aktivasi MFA/2FA Nyata (`/admin/profile`):**
   - Ganti nama profil, ubah kata sandi, lihat daftar sesi login aktif + tombol **Cabut Sesi Lain**.
   - **Wizard Aktivasi MFA/2FA TOTP:** memanggil `authClient.twoFactor.enable({ password })`, merender **QR Code SVG nyata** (menggunakan `qrcode` lokal — secret tidak pernah keluar ke layanan QR eksternal!), menampilkan *backup codes* sekali lihat dengan tombol salin, dan verifikasi kode 6 digit pertama.
   - Perbarui [LoginClient.tsx](file:///Users/aaaa/Documents/project/nahdlatut_turats/src/components/features/LoginClient.tsx) agar mendukung `?next=` aman, Dark Mode, animasi transisi mulus ke layar OTP 6 digit, dan tombol toggle lihat password.
4. **Unit Test `tests/unit/auth-security.test.ts`:**
   - Uji `sanitizeNextPath()` (blokir open redirect `//evil.com`, `javascript:`, `https://...`), validasi setup password kuat, dan guard permission menu.

---

### Sprint 16 — Admin Shell v3, Executive Dashboard & Upgrade CRUD Inti
1. **Admin Shell v3 (`src/components/features/AdminShellClient.tsx`):**
   - Integrasikan **Command Palette (`⌘K`)** menggantikan input search dummy di topbar.
   - Tambah **Breadcrumb dinamis**, **`ThemeToggle`** (Light/Dark/System), **User Dropdown** (Profil & MFA `/admin/profile`, Showcase `/showcase`, Keluar dengan konfirmasi), dan transisi sidebar smooth desktop/mobile.
2. **Executive Dashboard (`/admin` — `src/app/admin/page.tsx` + `src/lib/dal/dashboard.ts`):**
   - Agregasi SQL efisien paralel (zero N+1): total Kitab Maktabah (`7.300+`), Proyek Digitalisasi, Ulama Nusantara, Wacana Published/Review, Manuskrip Inventaris, Pengajuan Kontributor Pending, Pesanan Store & Omzet, serta Pengguna & Event Audit.
   - **Visualisasi Grafik `Recharts`** (dynamic import ringan):
     - Bar Chart sebaran 7 Rumpun Kitab Maktabah
     - Donut Chart komposisi status konten & digitalisasi
     - Timeline aktivitas Audit Log + Quick Action Panel + Pengingat status MFA.
3. **Upgrade CRUD Modul Eksisting (Zero `window.confirm`, Full `DataTable` + `ConfirmDialog` + `Sonner`):**
   - `/admin/posts`, `/admin/pages`, `/admin/media`
   - `/admin/ulama`, `/admin/maktabah`, `/admin/digitize`
   - `/admin/users` (tambah **Modal Tambah User Baru**, edit role/status, **Reset Password**, & **ConfirmDialog** sebelum suspend/hapus), `/admin/roles` (tambah **ConfirmDialog** hapus role), `/admin/menus`, `/admin/audit-logs` (tambah filter aksi, pencarian aktor, & export CSV aman).

---

### Sprint 17 — Lengkapi 7 Modul Admin Baru, Migrasi `0009` & Sinkronisasi Dark Mode Publik
1. **Migrasi `0009_admin_enterprise_modules.sql`:**
   - Enrich `orders`, `products`, `events`, `team_members`, `contributor_applications`, `categories` sesuai ERD di Section 1.
   - Tambah menu RBAC baru di `src/lib/data/rbac-defaults.ts` + `src/db/seed.ts`:
     - `menu-categories` (`/admin/categories` — *Kategori & Tag*)
     - `menu-store-products` (`/admin/store` — *Produk Store*)
     - `menu-contributors` (`/admin/contributors` — *Pendaftaran Kontributor*)
     - `menu-agenda` (`/admin/agenda` — *Agenda & Turats Center*)
     - `menu-team` (`/admin/team` — *Profil Tim*)
     - *(Memperbaiki 404 pada `menu-inventaris` `/admin/inventaris` & `menu-store-orders` `/admin/orders` yang sudah ada di sidebar!)*
2. **7 Modul CRUD Penuh (Zod + DAL RBAC + `DataTable` + `ConfirmDialog` + `Sonner` + Audit Log):**
   - **`/admin/inventaris`:** CRUD Inventarisasi Manuskrip Kuno (kode inventaris, judul Latin/Arab, relasi Ulama, pemilik koleksi, aksara Pegon/Arab/Jawi/Carakan, bahan, kondisi fisik, kolofon, status konservasi, level akses publik/peneliti, upload foto scan via R2).
   - **`/admin/store`:** CRUD Produk Turats Store (judul, kategori, harga, stok, berat, ISBN, varian dinamis JSONB, upload cover R2, toggle tayang).
   - **`/admin/orders`:** Manajemen Pesanan Store (detail item order, update status bayar `unpaid|paid|refunded`, status kirim `pending|packed|shipped|delivered`, input kurir & nomor resi, cetak invoice ringkas, export CSV).
   - **`/admin/contributors`:** Kurasi Pendaftaran Kontributor (detail keahlian, aksara, afiliasi, motivasi, sampel berkas, catatan reviewer, **Approve dengan ConfirmDialog** → otomatis update status & buat/promosikan role user menjadi `kontributor`, atau Reject dengan alasan).
   - **`/admin/agenda`:** CRUD Agenda & Turats Center (webinar/workshop/festival, tanggal mulai/selesai, pembicara, lokasi/tautan, kuota, toggle pendaftaran buka/tutup).
   - **`/admin/categories`:** CRUD Kategori Wacana (`artikel`, `berita`, `resensi`, `kajian_sanad`) & Manajemen Tag.
   - **`/admin/team`:** CRUD Profil Tim Nahdlatut Turats (nama, jabatan, divisi, bio, foto R2, urutan tampil, status aktif).
3. **Sinkronisasi Publik & Verifikasi Akhir:**
   - Terapkan Dark Mode + micro-animations halus di halaman publik (`SiteHeader`, `SiteFooter`, `MobileBottomNav`, Beranda, Wacana, Ulama, Pustaka, Inventaris, Store, Agenda, Tim).
   - Unit tests `tests/unit/admin-modules.test.ts` (semua Zod schema baru + transisi status order/kontributor).
   - Verifikasi wajib: `tsc --noEmit`, `eslint .`, `vitest run`, `next build --webpack`, dan update `docs/03-decision-log.md`.

---

## 4. Checklist Kualitas & Keamanan Wajib Setiap Sprint (Phase 4)
- **Zero `window.confirm` / `window.alert`** di seluruh admin — semua aksi sensitif memakai `ConfirmDialog` dengan keterangan dampak yang jelas.
- **Zero `any`**, `strict: true`, `noUncheckedIndexedAccess: true`.
- **RBAC Server-Side + Anti-IDOR + Anti-Privilege Escalation** di setiap page (`canView`) dan setiap Server Action/API (`canCreate/Update/Delete/Publish/Verify/Export`).
- **CSV Export Hardening** (escape sel diawali `=`, `+`, `-`, `@` agar anti CSV Formula Injection).
- **Responsive 390px · 768px · 1440px** + Dark Mode WCAG AA + `prefers-reduced-motion`.
