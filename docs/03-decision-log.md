# Decision Log — Nahdlatut Turats

Catatan setiap keputusan penting selama diskusi dan eksekusi.

| Tanggal | Topik | Keputusan | Status |
| --- | --- | --- | --- |
| 2026-12-19 | Workspace & Dokumentasi | Menyiapkan struktur dokumen pendukung (`README.md` & `docs/`) sebagai pusat diskusi | Selesai |
| 2026-12-19 | File Acuan Hidup & Skill | Menambahkan `AGENTS.md`, `SOUL.md`, `DESIGN.md`, `SKILLS.md` serta memperluas root folder MCP `figcraft` ke `nahdlatut_turats` | Selesai |
| 2026-12-19 | Pendekatan Pengerjaan | Design-first: siapkan alat & desain UI dulu sebelum masuk ke programming | Disepakati |
| 2026-12-19 | Arah Desain Visual | Mengadopsi DNA visual dari 13 referensi `referensi/tampilan/` (Emerald + Parchment + Antique Gold) dengan penyempurnaan anti-lelah mata, header ramping, & mobile-first | Disepakati (Draft Token) |
| 2026-12-19 | Workflow Desain | Bekerja bertahap per gelombang (Design System → Gelombang 1–4 → Audit UX/A11y → Arsitektur → Kode) dengan approval Bos di tiap tahap | Disepakati |
| 2026-12-19 | Platform & Mobile PWA | Dual-track wajib: setiap layar didesain sekaligus untuk **Desktop Web (1440px)** dan **Mobile PWA (390px)** dengan rasa aplikasi mobile native (bottom nav, bottom sheet, safe-area, installable/offline state) | Disepakati |
| 2026-12-19 | Stage 1 & Gelombang 1 | `nahdlatut-turats.figcraft` dibuat live di FigCraft: `00 Design System` + `01 Gelombang 1 — Beranda & Wacana` (Desktop 1440px & Mobile PWA 390px), sudah terverifikasi visual via screenshot & disimpan | Menunggu Review Bos |
| 2026-12-19 | Prototype Lengkap 13 Halaman (`preview/`) | Membangun 13 halaman HTML/CSS/JS modular di folder `preview/` dengan shared `css/styles.css` & `js/app.js`, terverifikasi Playwright Desktop `1440px` & Mobile PWA `390px` (`TOTAL ISSUES: 0`) | Selesai (Review Bos) |
| 2026-12-19 | Ekspansi 18 Halaman & Admin Panel v2 | Menambah 5 halaman baru (`baca-artikel`, `peta-sanad`, `agenda`, `detail-produk`, `login` 2FA) + upgrade `admin.html` dengan **collapsible sidebar toggle** (Desktop slim / Mobile drawer, tanpa bottom nav publik) & 6 view manajemen; terverifikasi 54/54 cek (`1440px`, `768px`, `390px`) | Selesai |
| 2026-12-19 | Tech Stack Terkunci | **Next.js App Router (terbaru ter-patch) + React (RSC + Client Components) + TypeScript strict + Tailwind CSS v4 + PostgreSQL + Drizzle ORM + Better Auth (RBAC & 2FA) + Cloudflare R2 + Serwist PWA** | Disepakati |
| 2026-12-19 | Strategi Hosting / Deploy | **Self-Hosted VPS + Easypanel** (Docker Next.js standalone, PostgreSQL & Redis internal network) + **Cloudflare** (WAF/Proxy/Turnstile) + **Cloudflare R2** (storage manuskrip/PDF/gambar) | Disepakati |
| 2026-12-19 | PRD, Git, Testing & Standar Senior | Mengunci `docs/05-prd.md` & memperbarui `AGENTS.md` (TypeScript strict zero `any`, anti-N+1, SEO JSON-LD, Vitest + Playwright, OWASP, Conventional Commits Git) | Selesai |
| 2026-12-19 | Sprint 1–4 MVP Selesai | Seluruh 36 route Next.js App Router + React + TypeScript strict + Tailwind v4 + Drizzle PG + Better Auth 2FA + PWA SW selesai dibangun; `typecheck`, `eslint`, `vitest` (25/25), dan `next build --webpack` standalone lulus 100% | Selesai |
| 2026-12-20 | Phase 2 Master Plan & PRD v2 | Mengunci arsitektur Sprint 5–9 (`docs/06-phase2-master-plan.md` & `docs/05-prd.md` v2.0): WordPress-class CMS (Tiptap), Maktabah `shamela.ws`+`turath.io` (Read-Through + Smart Prefetch + Local Ownership + Kertas Putih Modern + Toggle Harakat), AI Translation OpenAI-compatible (khusus user login, cache DB publik, setting Super Admin terenkripsi AES-256-GCM), sync `wilayah.id` ke PG lokal + `ulama_works` indexing, dan Dynamic RBAC Parent/Child Menu + Role Level | Disepakati (Siap Eksekusi) |
| 2026-12-20 | Sprint 5 — Dynamic RBAC & Auth Live | Schema `roles`, `admin_menus` (self-FK parent/child), `role_menu_permissions` (7 flag izin), `users.role_id`, migrasi awal Drizzle (`drizzle/0000_superb_krista_starr.sql`, 25 tabel), seed idempotent (`src/db/seed.ts`), DAL anti-escalation + resolusi custom `role_id`, Server Actions ber-audit log, dynamic sidebar shell + `/admin/menus`, `/admin/roles`, `/admin/users`, `/admin/audit-logs`, dan `/login` Better Auth 2FA live. Terverifikasi `tsc`, `eslint`, `vitest` (32/32), `next build --webpack` (35/35 routes) | Selesai (Migrasi & Seed Live Menunggu PG) |
| — | Struktur Biografi & Resensi | Menentukan apakah jadi modul/content-type khusus atau kategori | Menunggu |
| — | Strategi Rilis (MVP vs Full) | Menentukan urutan prioritas modul fase 1 | Menunggu |
| — | Tech Stack & Infrastruktur | Menentukan stack frontend, backend, database, dan storage | Menunggu |
