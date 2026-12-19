# SKILLS.md — Inventaris Skill & MCP Penunjang Proyek

Daftar alat (skill & MCP) untuk memastikan setiap fase proyek **Nahdlatut Turats** dikerjakan dengan standar profesional.

## 1. Sudah Terpasang & Aktif (Siap Pakai)

### Fase A — Desain UI/UX & Copywriting
| Nama | Tipe | Fungsi Utama |
| --- | --- | --- |
| `frontend-design` | Skill | Arah visual & desain UI yang khas, niat, tidak generik |
| `antislop` + `antislop-ui` | Skill | Filter anti-desain AI generik: warna, layout, komponen, motion |
| `antislop-human` | Skill | Aksesibilitas nyata: kontras, fokus keyboard, state interaktif |
| `antislop-layoutmobile` | Skill | Reflow layout mobile-ke-desktop, grid, tap target, anti-overflow |
| `antislop-copywriting` | Skill | Gaya bahasa tajam & natural (anti tulisan AI klise) |
| `figcraft` | MCP | Pembuatan & inspeksi desain UI langsung (lihat catatan mode di bawah) |
| `mobbin` | Plugin + MCP | Akses 600.000+ screenshot layar aplikasi nyata untuk referensi pola UI & alur UX terbaik |
| `stitch` | Plugin | Agen desain & kanvas 2D live untuk eksplorasi layar UI cepat dan sinkronisasi `DESIGN.md` |

### Fase B — Referensi Keilmuan Turats (Bonus Besar!)
| Nama | Tipe | Fungsi Utama |
| --- | --- | --- |
| `turath` | MCP | Pencarian & akses literatur turats (untuk contoh konten/data realistis) |
| `shamela` | MCP | Pencarian & pembukaan referensi kitab klasik Maktabah Shamela |

### Fase C — Programming, Dokumentasi & Testing
| Nama | Tipe | Fungsi Utama |
| --- | --- | --- |
| `context7` + `context7_context7` | Skill + MCP | Dokumentasi terbaru library/framework (wajib acuan saat ngoding) |
| `astro-docs` / `bun-docs` / `tailwind-docs` | MCP | Dokumentasi resmi Astro, Bun, Tailwind (terdaftar di `mcp_config.json`) |
| `webapp-testing` | Skill | Pengujian UI & fungsional lokal dengan Playwright |
| `web-perf` | Skill | Audit performa loading, Core Web Vitals, dan Lighthouse |
| `test-driven-development` | Skill | Disiplin pengujian sebelum/bersamaan implementasi |
| `systematic-debugging` | Skill | Pelacakan bug secara sistematis |
| `verification-before-completion` | Skill | Verifikasi berbasis bukti sebelum mengklaim selesai |

### Fase D — Cyber Security & Code Audit
| Nama | Tipe | Fungsi Utama |
| --- | --- | --- |
| `audit-context-building` | Skill | Memahami asumsi & arsitektur sebelum mencari celah keamanan |
| `sharp-edges` | Skill | Mendeteksi API/konfigurasi berbahaya & footgun desain |
| `fp-check` | Skill | Verifikasi temuan kerentanan agar bebas false positive |
| `supply-chain-risk-auditor` | Skill | Audit risiko dependensi & lockfile pihak ketiga |
| `constant-time-analysis` | Skill | Deteksi celah timing side-channel pada kode kriptografi/auth |

---

## 2. Rekomendasi Plugin/Skill Tambahan dari Marketplace (Opsional untuk Bos)
- **SonarQube** (`antigravity-plugins-partners/plugin/sonarqube`) — Pemeriksaan kualitas kode & celah keamanan otomatis saat nanti masuk fase coding.

---

## 3. Catatan Konfigurasi FigCraft Live
Di `/Users/aaaa/.gemini/antigravity/mcp_config.json` sudah terkonfigurasi:
- `figcraft` (mode headless, root diizinkan: `/Users/aaaa/Documents/project/desain_figma` dan `/Users/aaaa/Documents/project/nahdlatut_turats`)
- `figcraft-live` (mode `--attach 7979 --timeout 180` ke jendela aplikasi FigCraft desktop)

Untuk mengaktifkan `figcraft-live`:
1. Jalankan aplikasi **FigCraft** desktop dengan flag `--control 7979` dan root yang sama (`--automation-read-root` & `--automation-write-root` ke `/Users/aaaa/Documents/project/nahdlatut_turats`).
2. Reload/restart MCP di Antigravity agar perubahan `mcp_config.json` aktif.
