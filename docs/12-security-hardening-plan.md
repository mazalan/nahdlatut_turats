# Rencana Perbaikan — Security Hardening, Performa & Kesiapan Produksi

> **Status:** Disetujui Bos 2026-12-22 (rekomendasi D1–D8 diadopsi) · Dalam eksekusi · **Disusun:** 2026-12-22
> **Basis:** commit `71d3255` · Next.js 16.5.3 · Better Auth 1.7.31 · Drizzle 0.44.7
> **Baseline verifikasi:** `typecheck` ✅ · `test` ✅ 25 file / 119 tes · `lint` 0 error, 1070 warning (file vendor) · `build` belum dijalankan pada sesi audit ini.

---

## 1. Ringkasan Eksekutif

Fondasi keamanan proyek ini sudah baik: semua 52 titik Server Action admin memanggil `requireMenuPermission` (atau `assertSuperAdminWithMfa`), validasi Zod konsisten, ada sanitasi rich-text, pengecekan magic bytes, guard SSRF berbasis DNS, anti open-redirect, dan tidak ada `any`. Masalah terbesar justru ada di **celah antar-lapisan**: setiap bagian aman jika dilihat sendiri, tapi bisa bocor ketika dirangkai.

**Rantai serangan paling kritis (terkonfirmasi dari kode, belum diuji langsung di server):**

```
1. POST /api/auth/sign-up/email      ← terbuka untuk publik (emailAndPassword.enabled, tanpa disableSignUp)
2. User baru → role = 'kontributor'  ← default kolom users.role, is_active = true
3. Login → /admin lolos              ← getAdminContextOrNull() menerima semua role
4. Menu posts: canUpdate = true      ← default seed role kontributor (rbac-defaults.ts:430-444)
5. savePostAction({ id: <post orang lain>, status: 'draft', ... })
                                     ← tidak ada cek kepemilikan (canEditPost() tidak pernah dipanggil)
⇒ Pengunjung anonim bisa mendaftar lalu menimpa/menurunkan (unpublish) artikel siapa pun.
```

Ditambah `POST /api/maktabah/import` yang terbuka **tanpa login sama sekali**, ada dua jalur tulis ke database yang dapat dijangkau dari internet.

---

## 2. Metodologi & Batasan

- **Yang dilakukan:** review manual terarah atas konfigurasi (`next.config.ts`, `proxy.ts`, auth, Dockerfile, schema), seluruh 27 Route Handler, seluruh file Server Action, DAL RBAC, sanitasi, SSRF, upload, serta pembacaan dokumentasi resmi yang terpasang (`node_modules/next/dist/docs`, kode sumber Better Auth).
- **Yang belum dilakukan:** audit menyeluruh baris per baris atas ±57.000 baris `src/`, dynamic testing (server tidak dijalankan), audit kerentanan dependensi (OSV/`npm audit`), dan review alur bisnis Store/Orders secara mendalam.
- **Konsekuensinya:** daftar di bawah adalah temuan nyata dengan bukti file, tapi **bukan daftar lengkap**. Fase 6 menjadwalkan audit otomatis menyeluruh untuk menutup celah cakupan ini.

---

## 3. Register Temuan

Skala: 🔴 Kritis · 🟠 Tinggi · 🟡 Sedang · 🔵 Rendah · ⚙️ Operasional/Performa

| ID | Sev | Temuan | Bukti | Fase |
|---|---|---|---|---|
| SEC-01 | 🔴 | Pendaftaran publik menghasilkan user aktif ber-role `kontributor` yang bisa masuk `/admin` | `lib/auth/index.ts` (tanpa `disableSignUp`), `db/schema/auth.ts:48,51`, `rbac-defaults.ts:430` | 0 |
| SEC-02 | 🔴 | IDOR: `savePostAction` meng-update post berdasarkan `id` tanpa cek pemilik; `canEditPost()` tidak dipakai | `app/admin/cms/actions.ts:48-100`, `lib/rbac.ts` | 0 |
| SEC-03 | 🔴 | `POST /api/maktabah/import` tanpa autentikasi: tulis ke `maktabah_books` & `maktabah_toc` + memicu fetch ke Turath | `app/api/maktabah/import/route.ts` | 0 |
| SEC-04 | 🟠 | JSON-LD dirender dengan `JSON.stringify` tanpa escape `<` → `</script>` dari data DB dapat keluar dari blok script (stored XSS) | ±18 halaman publik, mis. `app/pustaka/[slug]/page.tsx:55` | 0 |
| SEC-05 | 🟠 | MFA tidak ditegakkan: `requiresMfa()` tidak pernah dipanggil; 2FA hanya dicek di pengaturan AI | `lib/rbac.ts`, `app/admin/layout.tsx` | 1 |
| SEC-06 | 🟠 | Tidak ada rate limiting aplikasi (Redis tidak terpasang). Rate limit Better Auth aktif di produksi tapi memakai penyimpanan **memori** (reset tiap deploy), dan deteksi IP di belakang proxy Easypanel belum dikonfigurasi | `package.json`, `better-auth/dist/context/create-context.mjs:171-176` | 1–2 |
| SEC-07 | 🟠 | Upload & daftar media hanya mensyaratkan "sudah login" (role apa pun). Bila digabung dengan SEC-01, siapa pun bisa mengisi storage | `app/api/media/upload/route.ts`, `media/list/route.ts` | 1 |
| SEC-08 | 🟡 | Log audit mengembalikan **entri palsu** (MFA verified, brute-force diblokir) saat query DB gagal; berisiko menyembunyikan insiden | `lib/dal/rbac.ts:~435-470` | 0 |
| SEC-09 | 🟡 | CSP `script-src 'unsafe-inline' 'unsafe-eval'` sehingga proteksi XSS lapis kedua tidak efektif. Menurut docs Next 16, `unsafe-eval` tidak dibutuhkan di produksi | `next.config.ts:5`, `docs/app/guides/content-security-policy.md:42` | 4 |
| SEC-10 | 🟡 | SSRF: host divalidasi lewat DNS lalu `fetch` me-resolve ulang (celah DNS rebinding) dan mengikuti redirect secara default. Input hanya dari Super Admin + MFA, jadi peluang eksploitasinya rendah | `lib/security/ssrf.ts:77`, `lib/services/ai-provider.ts:289,458`, `ai-ops.ts:173` | 2 |
| SEC-11 | 🔵 | Body upload dibaca penuh ke memori (`formData()`) sebelum batas ukuran dicek | `media/upload/route.ts`, `digitize/upload/local/route.ts` | 2 |
| SEC-12 | 🔵 | Endpoint publik `maktabah/prefetch`, `discover`, `page` memicu fetch upstream tanpa kuota (risiko amplifikasi) | `app/api/maktabah/*` | 2 |
| BUG-01 | 🟡 | Menyimpan ulang post `published` me-reset `publishedAt` ke waktu sekarang (merusak urutan & SEO); tulis `posts` + `post_categories` tidak dalam transaksi; error dibungkam `.catch(() => undefined)` | `app/admin/cms/actions.ts:67-130` | 0 (perlu keputusan) |
| PERF-01 | ⚙️ | Pencarian `ILIKE '%q%'` tanpa indeks trigram (`pg_trgm`) → full table scan, makin berat setelah `sync-catalog --ultra`; wildcard `%`/`_` dari user tidak di-escape | `api/search/route.ts:24`, `api/admin/embed-search`, `media/list` | 3 |
| PERF-02 | ⚙️ | `getAdminContextOrNull()` menjalankan 3 query berurutan (+1 di `requireMenuPermission`) tanpa `cache()`, dan dipanggil berulang per request (layout + page + action) | `lib/dal/rbac.ts:110-148` | 3 |
| PERF-03 | ⚙️ | FK `reviewerId` diduga tanpa indeks (hasil cek heuristik, perlu konfirmasi) | `db/schema/editorial.ts` | 3 |
| OPS-01 | ⚙️ | Dockerfile memakai `npm install` padahal lockfile-nya `bun.lock`, sehingga versi dependensi tidak terkunci dan build tidak reprodusibel | `Dockerfile:6-7` | 5 |
| OPS-02 | ⚙️ | `storage/uploads/local` hilang saat redeploy tanpa volume dan harus writable oleh user `nextjs` (uid 1001) | `Dockerfile`, `lib/media/image-pipeline.ts` | 5 |
| OPS-03 | ⚙️ | Tidak ada validasi env saat boot (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `APP_ENCRYPTION_KEY` dibaca langsung dari `process.env`) | `src/db/index.ts`, dll. | 5 |
| OPS-04 | ⚙️ | 1070 warning lint berasal dari `public/workers/maplibre-gl-worker.mjs` (vendor) dan menenggelamkan warning asli | `eslint.config.mjs` | 5 |
| QA-01 | ⚙️ | Belum ada Playwright E2E maupun pipeline CI, padahal diwajibkan `AGENTS.md` | root | 6 |
| QA-02 | ⚙️ | God-component: `WhitePaperReaderClient.tsx` 2.796 baris, `DigitizeWorkspaceClient.tsx` 1.717, `TiptapEditor.tsx` 1.376 | `components/features/*` | 7 |

---

### 3.1 Status Eksekusi (per 2026-12-22, dijeda atas permintaan Bos)

| ID | Status | Commit | Catatan |
|---|---|---|---|
| SEC-01 | ✅ | `9e0fde2`, `f03240f` | Pendaftaran tetap terbuka; akses `/admin` menunggu persetujuan (`/kontributor/menunggu`) |
| SEC-02 | ✅ | `03f0a9f` | `canMutatePost` + daftar/editor post dibatasi ke milik sendiri |
| SEC-03 | ✅ | `1026ce3` | Import publik dipertahankan, metadata diverifikasi ulang ke upstream (422 bila palsu) |
| SEC-04 | ✅ | `b2a5491` | `serializeJsonLd` + aturan ESLint |
| SEC-05 | ✅ | `5b726be` | MFA per role + masa tenggang (D6) |
| SEC-06 | ✅ | `60bb3ab`, `45f2425` | Redis + fallback memori + circuit breaker; IP proxy via `AUTH_IP_HEADERS` / `AUTH_TRUSTED_PROXIES` |
| SEC-07 | ✅ | `5b726be` | Upload: staf yang disetujui; daftar media: milik sendiri kecuali punya izin `media` |
| SEC-08 | ✅ | `abf5815` | Tidak ada lagi entri audit palsu |
| SEC-09 | ⏳ | — | Fase 4 (CSP) |
| SEC-10 | 🟡 sebagian | `858bcb2` | Redirect diblokir, blocklist diperluas. *Pinning* DNS (undici agent) belum |
| SEC-11 | ✅ | `6dc5d6f` | 413 dari `Content-Length` sebelum `formData()`. Batas body di reverse proxy tetap perlu diset |
| SEC-12 | ✅ | `45f2425` | Kuota per IP/user pada endpoint publik, AI, dan upload |
| BUG-01 | ✅ | `ab16280` | `publishedAt` dipertahankan; simpan post atomik dalam transaksi |
| PERF-01 | ✅ | `f1d99d8`, `3d54ed3` | Migrasi 0014 (`pg_trgm`) + escape wildcard. Hasil identik (checksum); kata langka 34 ms → 0,5 ms |
| PERF-02 | ✅ | `80ff94e` | 1 query JOIN + `React.cache`; identik pada 10 fixture role |
| PERF-03 | ✅ | `f1d99d8` | 9 FK tanpa indeks diberi indeks |
| Fase 1 · revoke sesi | ✅ | `526e7ac` | Sesi dihapus saat user dinonaktifkan atau role-nya berubah |
| Fase 2.4 · header | ✅ | `51e47e6` | COOP `same-origin`; HSTS `preload` ditahan sampai semua subdomain terverifikasi HTTPS |
| Fase 3.4 · pool | ✅ | `efb57f3` | `statement_timeout` 15 dtk, `idle_in_transaction` 30 dtk, handler error pool |
| OPS-01..04, QA-01..02 | ⏳ | — | Fase 5–7 |

**Lanjut dari:** Fase 4 (CSP), lalu Fase 5, 6, 7.

## 4. Prinsip Eksekusi (berlaku di semua fase)

1. **Satu temuan = satu commit atomik** dengan Conventional Commits (`fix(security): …`, `perf(db): …`).
2. **Test dulu, baru perbaikan.** Setiap temuan keamanan diberi unit test yang gagal sebelum diperbaiki dan lulus sesudahnya (regression guard).
3. **Gerbang wajib sebelum commit:** `bun run typecheck && bun run lint && bun run test && bun run build`.
4. **Output query identik.** Setiap optimasi query dibandingkan hasilnya (jumlah baris, urutan, bentuk objek) sebelum dan sesudah pada data seed.
5. **Context7 sebelum menyentuh library** (Better Auth, ioredis/Redis, Next CSP, Drizzle).
6. **Migrasi DB hanya aditif**, dengan `CREATE INDEX CONCURRENTLY` untuk tabel besar di produksi.
7. Setelah tiap fase: perbarui `docs/03-decision-log.md`, dan `docs/05-prd.md` bila cakupan berubah.

---

## 5. Rencana Bertahap

### Fase 0 — Tutup Celah Kritis (prioritas tertinggi, sebelum deploy berikutnya)

**0.1 · SEC-03 — Kunci `POST /api/maktabah/import`**
- Tambahkan `requireMenuPermission('maktabah', 'create')` di awal handler dan petakan `UnauthorizedError`/`ForbiddenError` ke 401/403 (ikuti pola `api/digitize/*`).
- Tambahkan `writeAuditLog` untuk impor yang berhasil.
- Cek komponen publik yang memanggil endpoint ini (tombol "impor dari Turath" di katalog?). Kalau ada, alirannya harus berpindah ke admin atau dibuat read-only.
- *Test:* handler menolak request tanpa sesi (mock DAL).
- *Commit:* `fix(security): require maktabah permission on book import endpoint`

**0.2 · SEC-01 — Hentikan eskalasi dari pendaftaran publik** *(bentuk solusi menunggu Keputusan D1)*
- Rekomendasi: user hasil daftar mandiri **tidak boleh** punya akses `/admin` sebelum disetujui admin. Caranya, `getAdminContextOrNull()` mensyaratkan `users.roleId IS NOT NULL` untuk role non-super-admin, karena `roleId` baru diisi saat persetujuan di `modules-actions.ts:381`. Tambahkan juga hook `databaseHooks.user.create.before` agar role yang tersimpan selalu `kontributor` dan tidak bisa dipengaruhi input.
- Alternatif yang lebih ketat: `disableSignUp: true`. Konsekuensinya, `/setup` (`auth.api.signUpEmail`) harus diganti dengan service bersama `createCredentialUser()` (pola `hashPassword` + insert dalam transaksi, sama seperti `scripts/create-super-admin.ts`), karena Better Auth memblokir sign-up di level endpoint, termasuk lewat `auth.api` (`sign-up.mjs:145`).
- *Test:* user `kontributor` tanpa `roleId` → `getAdminContextOrNull()` = `null`.
- *Commit:* `fix(security): block admin access for unapproved self-registered users`

**0.3 · SEC-02 — Penegakan kepemilikan (anti-IDOR) di CMS**
- Pada `savePostAction` mode update: ambil `authorId` & `status` lama (1 query, kolom seperlunya), lalu tolak kecuali actor adalah pemilik **atau** punya hak edit-semua.
- Hak edit-semua dipetakan ke izin menu dinamis (mis. `canPublish` atau flag baru `canEditAny`, lihat Keputusan D2). `canEditPost()` statis diselaraskan atau dihapus agar tidak ada dua sumber kebenaran.
- Audit pola yang sama untuk `savePageAction`, aksi hapus, dan modul lain yang meng-update berdasarkan `id` dari klien (ulama, agenda, produk, tim).
- *Test:* kontributor A gagal meng-update post milik B; editor berhasil.
- *Commit:* `fix(security): enforce post ownership on update (IDOR)`

**0.4 · SEC-04 — Helper JSON-LD aman**
- Buat `serializeJsonLd(data: unknown): string` di `lib/seo.ts` yang meng-escape `<`, `>`, `&`, `U+2028`, `U+2029` (ke `\u003c`, dst.), lalu ganti seluruh ±18 pemakaian `JSON.stringify` di `<script type="application/ld+json">`.
- Tambahkan aturan lint `no-restricted-syntax` agar pola lama tidak muncul lagi.
- *Test:* payload `</script><script>alert(1)</script>` → tidak ada `</script` di output.
- *Commit:* `fix(security): escape JSON-LD to prevent script breakout XSS`

**0.5 · SEC-08 — Log audit yang jujur**
- Hapus fallback data demo di DAL log audit. Saat DB error, kembalikan `{ source: 'error' }` dan tampilkan error state di UI.
- Telusuri DAL lain yang memakai pola `source: 'fallback'` untuk data keamanan (users, roles, sesi) dan perlakukan dengan cara yang sama. Fallback untuk konten publik boleh tetap ada.
- *Commit:* `fix(audit): never return fabricated audit log entries on DB failure`

**0.6 · BUG-01 — Integritas simpan post** *(menunggu Keputusan D5)*
- Pertahankan `publishedAt` lama bila post sudah `published` sebelumnya.
- Bungkus update `posts` + sinkronisasi `post_categories` dalam `db.transaction()` dan hapus `.catch(() => undefined)` yang membungkam error.
- *Commit:* `fix(cms): preserve publishedAt and save post atomically`

---

### Fase 1 — Hardening Autentikasi & Otorisasi

**1.1 · SEC-05 — Penegakan MFA**
- Untuk role yang memenuhi `requiresMfa()` (super_admin, admin, editor) tanpa 2FA, `app/admin/layout.tsx` mengalihkan semua rute ke `/admin/profile` (halaman setup TOTP sudah ada) dengan banner wajib.
- Penegakan yang sama di sisi server: `requireMenuPermission()` menolak aksi dari role wajib-MFA yang belum mengaktifkan 2FA. Layout saja tidak cukup karena Server Action bisa dipanggil langsung.
- Pengecualian: aksi di `/admin/profile` yang memang dibutuhkan untuk mengaktifkan 2FA.
- Masa tenggang dan daftar role mengikuti Keputusan D6.
- *Test:* editor tanpa 2FA → aksi ditolak; aksi setup 2FA tetap boleh.

**1.2 · SEC-07 — Izin media**
- `media/upload` → `requireMenuPermission('media', 'create')`; `media/list` → `('media', 'view')`. Tentukan apakah kontributor diberi izin ini (Keputusan D3).

**1.3 · SEC-06 (bagian auth) — Rate limit Better Auth yang tahan restart**
- Pasang Redis sebagai `secondaryStorage` Better Auth (cek Context7), sehingga rate limit dan sesi tidak reset saat deploy.
- Atur `rateLimit.customRules` yang lebih ketat untuk `/sign-in/email`, `/sign-up/email`, `/two-factor/verify-totp`, `/forget-password`.
- **Wajib diverifikasi:** konfigurasi `advanced.ipAddress.ipAddressHeaders` sesuai header proxy Easypanel (Traefik → `x-forwarded-for`). Tanpanya, semua request bisa terbaca dari satu IP (semua user ikut terblokir) atau tanpa IP sama sekali (limit tidak bekerja).
- *Test E2E:* login gagal ke-N → 429.

**1.4 · Kebersihan sesi**
- Saat role atau status `isActive` user diubah admin, cabut semua sesinya (`auth.api.revokeUserSessions`), karena `cookieCache` 5 menit bisa menahan hak lama.
- Catat setiap login gagal, perubahan role, dan aktivasi/nonaktivasi MFA ke `audit_logs`.

---

### Fase 2 — Proteksi Abuse & Lapisan Jaringan

**2.1 · SEC-06/SEC-12 — Rate limiter aplikasi (Redis)**
- Modul `lib/security/rate-limit.ts` (`server-only`) dengan algoritma sliding window atau token bucket di Redis (operasi atomik via Lua/`MULTI`). Kalau Redis down, kebijakannya: **fail-open untuk baca publik, fail-closed untuk endpoint mahal** (AI, import, upload).
- Batas awal (disetel ulang setelah observasi):

| Endpoint | Batas per IP | Alasan |
|---|---|---|
| `GET /api/search` | 30/menit | ILIKE berat |
| `GET /api/maktabah/discover`, `page`, `prefetch` | 60/menit | fetch upstream |
| `POST /api/digitize/ocr`, `copilot`, `maktabah/translate`, `diacritize` | per user, + kuota harian yang sudah ada | biaya AI |
| `POST /api/media/upload`, `digitize/upload/*` | 20/menit per user | storage & CPU `sharp` |
| Pendaftaran kontributor | 3/jam | spam |

- Pesan 429 memakai header `Retry-After` dan pesan Indonesia yang ramah.

**2.2 · SEC-10 — SSRF anti DNS-rebinding**
- `fetch` ke provider AI memakai IP yang sudah divalidasi (pinning via `undici` `Agent` dengan `connect.lookup` custom) serta `redirect: 'manual'`. Redirect hanya diikuti setelah tujuannya divalidasi ulang.
- *Test:* host yang resolve ke `127.0.0.1` / `169.254.169.254` ditolak; redirect ke IP privat ditolak.

**2.3 · SEC-11 — Batas ukuran sebelum parsing**
- Cek header `Content-Length` terhadap batas preset **sebelum** `formData()`, lalu tolak 413. Pastikan juga reverse proxy membatasi body.

**2.4 · Header & cookie**
- Verifikasi cookie sesi `Secure; HttpOnly; SameSite=Lax` di produksi.
- Tinjau `HSTS preload`: aktifkan hanya bila **semua** subdomain `nahdlatutturats.id` sudah HTTPS, karena preload sulit dibatalkan.
- Tambahkan `Cross-Origin-Opener-Policy: same-origin`.

---

### Fase 3 — Performa Database (output wajib identik)

**3.1 · PERF-01 — Pencarian trigram**
- Migrasi `0014`: `CREATE EXTENSION IF NOT EXISTS pg_trgm;` + indeks `GIN (... gin_trgm_ops)` pada kolom yang di-`ILIKE`: `maktabah_books.title_ar`, `title_latin`, `author_name_ar`, kolom pencarian Arab ternormalisasi, `ulama.name*`, `posts.title`, `media_assets.file_name`.
- Untuk tabel besar di produksi, indeks dibuat di luar transaksi migrasi dengan `CONCURRENTLY` (skrip terpisah).
- Escape `%`, `_`, `\` di input dengan helper `escapeLikePattern()`. Ini mengubah perilaku hanya untuk input yang memang mengandung karakter tersebut, dan sekarang perilakunya justru tepat.
- *Bukti:* `EXPLAIN (ANALYZE, BUFFERS)` sebelum dan sesudah dilampirkan di decision log, dan hasil query dibandingkan pada data seed.

**3.2 · PERF-02 — Konteks admin satu query + memoisasi per request**
- Gabungkan `session → users → roles` menjadi satu query JOIN, lalu bungkus dengan `cache()` dari React sehingga layout, page, dan komponen di satu request hanya menjalankan sekali.
- Bentuk `AuthenticatedAdminContext` dan logika fallback (`DEFAULT_LEVEL_BY_SLUG`) dipertahankan 100%.
- Opsional: cache matriks izin per role di Redis (TTL pendek + invalidasi saat matriks diubah).

**3.3 · PERF-03 — Audit indeks FK**
- Skrip query `pg_catalog` yang mendaftar semua FK tanpa indeks pendukung, lalu tambahkan indeks yang hilang dalam migrasi `0014`.

**3.4 · Kesehatan pool**
- Pastikan `max: 10` pada `pg.Pool` × jumlah replika < `max_connections` Postgres, set `statement_timeout` (mis. 15 detik) di level role DB untuk mencegah query liar.

---

### Fase 4 — Content Security Policy *(menunggu Keputusan D4)*

- **4.1 · Langkah cepat:** hapus `'unsafe-eval'` dari CSP produksi (tetap ada di dev). Uji di `next start` semua fitur yang berisiko: MapLibre worker, pdf.js, OpenSeadragon, Puck, Tiptap, Recharts.
- **4.2 · Nonce untuk area dinamis:** generate nonce di `proxy.ts` untuk `/admin/*`, `/login`, `/setup` (sudah `force-dynamic`) dan hapus `'unsafe-inline'` di sana. Boot script tipografi (`app/layout.tsx:101`) diberi nonce.
- **4.3 · Halaman publik ISR:** nonce memaksa dynamic rendering (docs Next 16), padahal 16 halaman publik memakai ISR/static. Opsinya: (a) pertahankan `'unsafe-inline'` hanya di publik, (b) uji `experimental.sri` (hash-based, kompatibel dengan static, tapi masih eksperimental dan tidak menangani script dinamis). Rekomendasi saya: (a) dulu, (b) dievaluasi di staging.
- Tambahkan `report-to`/`report-uri` agar pelanggaran CSP terlihat sebelum mode enforce diperketat.

---

### Fase 5 — Deploy & Operasional Produksi

- **5.1 · OPS-01:** Dockerfile memakai image `oven/bun` untuk tahap install (`bun install --frozen-lockfile`) dan build, sedangkan runtime tetap `node:22-alpine` standalone. Ditambah `.dockerignore` (`.env*`, `.git`, `storage`, `preview`, `referensi`, `node_modules`, `.next`).
- **5.2 · OPS-02:** volume persisten Easypanel untuk `/app/storage/uploads` dengan `chown 1001`, atau tetapkan R2 sebagai satu-satunya driver di produksi (lebih disarankan).
- **5.3 · OPS-03:** `src/lib/env.ts` (Zod) divalidasi saat boot, sehingga aplikasi menolak start bila secret kosong, terlalu pendek, atau masih `CHANGE_ME`.
- **5.4 · OPS-04:** tambahkan `public/workers/**` ke `globalIgnores` ESLint agar warning asli terlihat.
- **5.5 · Backup & pemulihan:** `pg_dump` terjadwal + uji restore, versioning bucket R2, prosedur rotasi `APP_ENCRYPTION_KEY` dan `BETTER_AUTH_SECRET`.
- **5.6 · Jaringan Easypanel:** Postgres dan Redis hanya di jaringan internal (tidak ada port publik), Redis dengan password, Postgres memakai user aplikasi non-superuser.
- **5.7 · Observabilitas:** log terstruktur (tanpa PII/secret), alert untuk lonjakan 401/403/429 dan error 5xx.

---

### Fase 6 — Testing, Audit Otomatis & CI

- **6.1 · Playwright E2E** untuk alur kritis keamanan: daftar mandiri → tidak bisa akses admin; kontributor tidak bisa edit post orang lain; MFA wajib; rate limit login; filter wilayah; viewer naskah; responsif mobile.
- **6.2 · Audit menyeluruh dengan `cloudflare/security-audit-skill`** (unit review + second check + entry-point pass). Sesuai README-nya, dijalankan di container dengan repo di-mount read-only, dan agent dimulai **di luar** repo. Estimasi untuk ukuran repo ini: ±1–2,5 jam, ±US$17–51 per putaran pada effort `medium`. Hasil `baseline.json`-nya dipakai untuk diff review di setiap PR.
- **6.3 · SAST & dependensi:** Semgrep (ruleset `p/nextjs`, `p/typescript`, `p/owasp-top-ten`), audit dependensi OSV, dan Dependabot/Renovate.
- **6.4 · Pipeline CI:** `typecheck` → `lint` → `test` → `build` → Semgrep → audit dependensi → E2E. Merge diblokir bila ada yang gagal.

---

### Fase 7 — Maintainability (tanpa mengubah perilaku)

- Pecah ketiga God-component menjadi hook + sub-komponen per tanggung jawab. Misalnya `WhitePaperReaderClient` menjadi `useReaderGestures`, `useReaderPrefetch`, `ReaderToolbar`, `ReaderPage`.
- Dikerjakan **setelah** E2E Fase 6 ada, supaya refactor terlindungi test.

---

## 6. Keputusan (Disetujui Bos 2026-12-22: seluruh kolom Rekomendasi diadopsi)

| ID | Pertanyaan | Rekomendasi |
|---|---|---|
| D1 | Bagaimana alur akun kontributor? | Pendaftaran publik tetap dibuka, tapi akses `/admin` baru aktif setelah admin menyetujui (`roleId` terisi). Alur sekarang tetap berjalan, celahnya tertutup. |
| D2 | Siapa yang boleh mengedit post milik orang lain? | Role yang punya `canPublish` di menu `posts` (editor, admin). Kontributor hanya post miliknya sendiri, dan hanya saat statusnya draft atau review. |
| D3 | Apakah kontributor boleh upload dan melihat pustaka media? | Upload boleh (gambar untuk artikelnya), melihat hanya media miliknya. Butuh kolom `uploadedBy`, yang perlu dicek dulu di schema. |
| D4 | Strategi CSP halaman publik? | Hapus `unsafe-eval` sekarang, nonce untuk area dinamis, SRI dievaluasi di staging. |
| D5 | Apakah `publishedAt` boleh berubah saat artikel diedit? | Tidak. Tanggal terbit tetap, dan perubahan dicatat di `updatedAt`. |
| D6 | Penegakan MFA: role apa saja, dan berapa lama masa tenggangnya? | super_admin, admin, editor, ditambah pustakawan (memegang data naskah). Masa tenggang 0 hari untuk super_admin/admin dan 7 hari untuk lainnya. |
| D7 | Apakah Redis sudah tersedia di Easypanel? | Wajib sebelum Fase 1.3 dan Fase 2. |
| D8 | Kapan audit `security-audit-skill` dijalankan (ada biaya API)? | Setelah Fase 0–1, supaya laporannya tidak dipenuhi temuan yang sudah diketahui. |

---

## 7. Definisi Selesai per Fase

- Semua temuan di fase tersebut punya test regresi yang lulus.
- `typecheck`, `lint` (0 warning di `src/`), `test`, dan `build` lulus, dan output-nya dilampirkan di decision log.
- Untuk perubahan query: bukti `EXPLAIN ANALYZE` dan perbandingan hasil yang identik.
- Decision log diperbarui; status temuan di Bagian 3 ditandai ✅ beserta hash commit.

## 8. Checklist Go-Live Produksi

- [ ] Fase 0 dan 1 selesai serta terverifikasi
- [ ] Env produksi lolos validasi `lib/env.ts`; tidak ada nilai `CHANGE_ME`
- [ ] `/setup` mengembalikan 404 (user > 0)
- [ ] Seluruh akun admin dan editor sudah mengaktifkan 2FA
- [ ] Header keamanan diverifikasi dengan `curl -I` (CSP, HSTS, nosniff, frame-ancestors)
- [ ] Rate limit login terbukti mengembalikan 429 di staging, dengan IP klien terbaca benar di balik proxy
- [ ] Postgres dan Redis tidak terekspos publik; backup terjadwal dan uji restore lulus
- [ ] Storage upload persisten (R2 atau volume)
- [ ] Audit `security-audit-skill` putaran pertama selesai; semua temuan berseverity tinggi sudah ditutup atau diterima risikonya secara tertulis
