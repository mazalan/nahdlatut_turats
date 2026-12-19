# Blueprint Arsitektur, Database & Keamanan — Nahdlatut Turats

Dokumen acuan teknis sebelum masuk ke tahap implementasi kode produksi.

## 1. Tech Stack Final
- **Full-stack:** Next.js App Router (terbaru ter-patch) + React (RSC + Client Components) + TypeScript `strict`
- **Styling:** Tailwind CSS v4 (memakai token warna/font dari `DESIGN.md` & `preview/css/styles.css`)
- **Database:** PostgreSQL (service internal di **Easypanel**)
- **ORM:** Drizzle ORM (parameterized query 100%, anti SQLi)
- **Auth, RBAC & 2FA:** Better Auth (cookie `HttpOnly/Secure/SameSite`, **TOTP 2FA wajib untuk Admin/Editor**, password hashing `Argon2id`/`scrypt`)
- **Rate Limit & Cache:** Redis (service internal di **Easypanel**)
- **File Storage:** Cloudflare R2 (S3-compatible, *zero egress*, non-executable)
- **PWA:** Serwist (`manifest.webmanifest` + offline reading cache)
- **Edge & WAF:** Cloudflare Proxy (SSL Full Strict, DDoS, WAF, Turnstile anti-bot)
- **Hosting:** **VPS + Easypanel** (`output: 'standalone'` Docker build)

## 2. Topologi Deployment (Easypanel)
```mermaid
flowchart LR
  U[Pengunjung / PWA] --> CF[Cloudflare WAF + SSL]
  CF --> EP[Easypanel Reverse Proxy]
  EP --> APP[Next.js Standalone Container]
  APP --> PG[(PostgreSQL - Internal Only)]
  APP --> RD[(Redis - Internal Only)]
  APP --> R2[Cloudflare R2 Storage]
```
> **Aturan Keras:** Port `5432` (PostgreSQL) dan `6379` (Redis) **tidak boleh** dibuka ke publik. Hanya container aplikasi yang bisa mengaksesnya melalui jaringan internal Easypanel.

## 3. Ringkasan Skema Database (PostgreSQL / Drizzle)

### A. Identitas, RBAC & Keamanan
- `users` — id, name, email, password_hash, role_id, two_factor_enabled, is_active, created_at
- `roles` — id, slug (`super_admin`, `admin`, `editor`, `pustakawan`, `admin_store`, `kontributor`), name
- `permissions` — id, key (mis. `post:publish`, `manuscript:verify`, `user:manage`, `order:update`)
- `role_permissions` — role_id, permission_id
- `sessions` & `audit_logs` — actor_id, action, target_type, target_id, ip_address, user_agent, created_at

### B. Wilayah Bertingkat & Direktori Ulama
- `provinces`, `regencies`, `districts`, `villages` *(indexed foreign keys untuk dropdown bertingkat super cepat)*
- `ulama` — id, slug, full_name, arabic_name, birth_year, death_year, hijri_years, province_id, regency_id, district_id, village_id, pesantren_name, primary_fields (jsonb), bio_html (sanitized), portrait_key (R2)
- `ulama_sanad` — id, teacher_ulama_id, student_ulama_id, sanad_field, source_note

### C. Editorial (Wacana, Berita, Resensi)
- `categories` — id, slug, name, type (`artikel`, `berita`, `resensi`, `kajian_sanad`)
- `posts` — id, slug, category_id, author_id, reviewer_id, title, excerpt, body_html (sanitized), cover_key (R2), status (`draft`, `review`, `revision`, `published`), meta_json (rating/ISBN/penerbit untuk resensi), published_at

### D. Pustaka Digital & Inventarisasi Kodikologi
- `manuscripts` — id, inventory_code (unik, mis. `NT-MNS-0482`), title, arabic_title, author_ulama_id, collection_owner, script_type (`pegon`, `arab`, `jawi`), material (`dluwang`, `eropa`, `lontar`), dimensions, ink_notes, colophon, physical_condition, status (`pending`, `verified`, `restoration`, `digital`), access_level (`public`, `researcher`), total_pages, r2_prefix
- `manuscript_pages` — id, manuscript_id, page_number, image_key (R2), transcription_arab, transliteration_latin, translation_id, tahqiq_note

### E. Kontributor, Agenda, Tim & Store
- `contributor_applications` — id, user_id, expertise (jsonb), scripts_readable (jsonb), affiliation, sample_file_key (R2), status, reviewer_note
- `events` — id, slug, title, type (`webinar`, `workshop`, `festival`), start_at, location, quota, is_open
- `team_members` — id, name, title, division (`penasihat`, `pengurus`, `filologi`, `restorasi`), photo_key, sort_order
- `products` — id, slug, title, category, variants (jsonb), price, stock, cover_key
- `orders` & `order_items` — id, order_code, user_id/guest_info, total_amount, payment_status, shipping_status

## 4. Standar Keamanan Wajib (Backend & Infra)
1. **DAL (`import 'server-only'`)** + verifikasi session, role RBAC, dan kepemilikan resource (anti-IDOR) di **setiap** Server Action & Route Handler.
2. **Validasi Zod** untuk semua payload form/API (allow-list field, anti mass-assignment).
3. **Anti-XSS:** sanitasi ketat rich-text HTML & konten Arab + header **CSP**, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`.
4. **Upload Hardening (PDF/Manuskrip/Gambar):** presigned upload ke **Cloudflare R2**, cek MIME + *magic bytes*, rename UUID, batas ukuran tegas, bucket non-executable.
5. **Rate Limit (Redis):** login, pendaftaran kontributor, form publik, dan API pencarian.
6. **Backup Terjadwal:** dump PostgreSQL harian terenkripsi di luar container app.

## 5. Rencana Implementasi Bertahap (MVP → Full)
- **Sprint 1 — Fondasi:** Setup Next.js App Router + Tailwind v4 + Drizzle + PostgreSQL + Better Auth (RBAC + 2FA) + design token dari `preview/`.
- **Sprint 2 — Publik Inti:** Beranda, Wacana, Baca Artikel, Direktori Ulama (filter bertingkat), Biografi & Sanad, Peta Sanad.
- **Sprint 3 — Turats & Perpus:** Pustaka Digital, Manuscript Viewer (Split-screen / Mobile Tab), Inventarisasi & Kodikologi, Agenda, Turats Center, Tim.
- **Sprint 4 — Komunitas, Store & Admin:** Pendaftaran Kontributor, Ruang Kerja Kontributor, Store & Order, Admin Panel (toggle sidebar + RBAC + Audit Log), PWA Serwist, Audit Keamanan & Deploy Easypanel.
