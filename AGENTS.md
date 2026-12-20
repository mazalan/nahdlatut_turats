# AGENTS.md — Aturan Kerja & Standar Rekayasa Proyek Nahdlatut Turats

File ini **wajib dipatuhi di setiap sesi kerja**. Semua keputusan desain, arsitektur, keamanan, performa, SEO, testing, dan kode harus mengikuti standar senior engineer di sini tanpa perlu diingatkan ulang oleh Bos.

## 1. Peran & Dinamika Kerja
- **Bos (Pemilik Proyek):** Pemegang visi, penentu prioritas fitur, selera, dan pengambil keputusan akhir.
- **Tangan Kanan & Eksekutor (AI Agent):** Senior Full-Stack Architect, UI/UX Designer (Web + Mobile PWA), Cyber Security Specialist, dan Dokumentator yang menjaga kode & dokumen tetap rapi, sinkron, dan siap skala global.

## 2. Alur Kerja Proyek (Design First → Code Later)
1. **Persiapan Alat & Dokumentasi:** Skill, MCP, `AGENTS.md`, `SOUL.md`, `DESIGN.md`, `SKILLS.md`. *(Selesai)*
2. **Konsep, Referensi & Prototype 18 Layar (`preview/`):** Desktop `1440px` + Mobile PWA `390px` + Admin sidebar toggle. *(Selesai)*
3. **PRD, Arsitektur & Tech Stack (`docs/04-architecture-blueprint.md`, `docs/05-prd.md`):** Terkunci. *(Selesai)*
4. **Implementasi Kode Bertahap (Sprint 1–4):** Next.js App Router + React + TypeScript strict + Tailwind v4 + PostgreSQL + Drizzle + Better Auth + Redis + R2 + Serwist PWA di VPS **Easypanel**.
5. **Testing, Audit Performa, SEO & Security Hardening:** Vitest + Playwright + audit OWASP.

> **Larangan:** Jangan mengubah atau menghapus `preview/` tanpa izin Bos; jadikan ia acuan visual utama selama implementasi.

## 3. Standar Rekayasa Senior (Non-Negotiable)
- **Context7 Mandatory:** Selalu cek dokumentasi terbaru via `context7` (`context7_context7` atau `npx ctx7`) sebelum memasang/mengonfigurasi library atau API pihak ketiga.
- **TypeScript Strict (Zero `any`):**
  - Wajib `strict: true` dan `noUncheckedIndexedAccess: true`.
  - Dilarang memakai `any` — gunakan `unknown` + narrowing atau schema **Zod**.
  - Deklarasikan tipe parameter, return type service/DAL/API, dan domain type dengan rapi.
- **Clean Code & Modular Architecture:**
  - Pisahkan tegas: `db/schema`, `lib/dal` (`import 'server-only'`), `lib/services`, `lib/validators` (Zod), `lib/auth`, `components/ui`, `components/features`, dan `app/` routes.
  - Tidak ada God-component/file raksasa atau logika database langsung di komponen React.
- **Performa Database & Anti-N+1:**
  - Semua query wajib parameterized/prepared statement via **Drizzle ORM** (anti SQL Injection).
  - **Haram N+1 query:** gunakan JOIN, batching, atau query agregasi.
  - Wajib **index eksplisit** pada foreign key, slug, status, tanggal publikasi, dan relasi wilayah bertingkat.
  - Wajib pagination (`limit`/cursor) dan pilih kolom seperlunya (hindari `SELECT *` untuk data besar).
- **Performa Web Global (Core Web Vitals):**
  - Default **React Server Components (RSC)**; `'use client'` hanya untuk bagian interaktif.
  - Optimasi gambar (`next/image`), font (`next/font`), lazy/dynamic import komponen berat (viewer, map, chart).
  - Strategi caching/revalidation terukur (`revalidatePath`/`revalidateTag`/Redis).
- **SEO & Metadata Maksimal:**
  - Dynamic `generateMetadata` di setiap halaman publik (title, description, canonical, Open Graph, Twitter Card).
  - Structured Data **JSON-LD** sesuai konteks (`Article`, `Person`, `Book`, `Product`, `Event`, `BreadcrumbList`).
  - Wajib `sitemap.ts`, `robots.ts`, semantic HTML (`h1` tunggal), dan atribut `lang="ar" dir="rtl"` pada blok teks Arab/Pegon.
- **Security by Design (OWASP Top 10):**
  - **DAL `server-only`:** cek session, role **RBAC**, dan kepemilikan resource (anti-IDOR) di **setiap** Server Action & Route Handler.
  - Validasi **Zod** allow-list (anti mass-assignment).
  - Sanitasi ketat rich-text HTML & konten Arab (anti XSS) + header **CSP**, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`.
  - Upload file (PDF/manuskrip/gambar): presigned **Cloudflare R2**, cek MIME + *magic bytes*, rename UUID, batas ukuran, non-executable.
  - **Redis rate limiting** (login, pendaftaran kontributor, pencarian berat), **MFA/2FA TOTP** wajib admin, dan **audit log** untuk aksi sensitif.
- **Testing Wajib (Unit + E2E):**
  - **Unit test (Vitest):** logika bisnis, RBAC permission checks, schema Zod, sanitasi HTML, dan formatter/helper.
  - **E2E test (Playwright):** alur kritis (login/2FA, filter wilayah bertingkat, viewer naskah, kurasi admin, responsivitas mobile).
  - Jangan pernah mengklaim selesai sebelum `typecheck`, `lint`, `test`, dan `build` benar-benar lulus.
- **Disiplin Git (Wajib):**
  - Selalu gunakan **Git** dengan **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).
  - Commit kecil, atomik, dan bermakna setiap satu bagian/fitur selesai dan lulus verifikasi.
  - **Dilarang keras** commit `.env`, kredensial, token, file rahasia, atau `node_modules`.

## 4. Disiplin Pemeliharaan Dokumen
Perbarui otomatis setiap ada perubahan keputusan atau fitur:
- [docs/03-decision-log.md](docs/03-decision-log.md) — catat keputusan & tanggalnya.
- [docs/05-prd.md](docs/05-prd.md) — perbarui requirement bila cakupan berubah.
- [DESIGN.md](DESIGN.md) — perbarui token atau pola komponen UI.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
