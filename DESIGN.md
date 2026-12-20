# DESIGN.md — Sistem Desain & Arsitektur UI Nahdlatut Turats

> **Status:** Arah visual utama **dikunci dari 13 referensi di `referensi/tampilan/`** dengan penyempurnaan ergonomi mata, kesederhanaan navigasi, dan versi mobile-first. Dokumen ini selalu menjadi acuan tunggal agar desain tidak bias.

## 1. Identitas Visual (DNA Warna — Terkunci dari Referensi)
Karakter: **Modern Heritage Editorial & Digital Manuscript Archive** — hangat, berwibawa, berkelas museum dunia, tidak kaku, tidak polosan.

| Token | Hex (Draft Presisi) | Peran |
| --- | --- | --- |
| `--emerald-950` | `#082A20` | Latar sidebar admin & aksen gelap dalam |
| `--emerald-900` | `#0D3B2E` | Hero banner, navbar gelap (varian), tombol primer |
| `--emerald-800` | `#14503E` | Hover tombol primer, pill aktif |
| `--parchment-50` | `#FCF9F2` | Permukaan kartu utama |
| `--parchment-100` | `#F6F0E1` | Latar halaman utama (hangat & nyaman di mata) |
| `--parchment-200` | `#ECE2CC` | Area sekunder, filter bar, badge netral |
| `--gold-600` | `#A67C2E` | Aksen emas gelap (teks/ikon penting di atas krem) |
| `--gold-500` | `#C59B43` | Ornamen sudut (selektif), highlight aktif, tombol sekunder hero |
| `--gold-200` | `#E3D4B3` | Border tipis hangat (`1px`) untuk kartu biasa |
| `--ink-900` | `#1A211E` | Teks utama (kontras tinggi di atas krem) |
| `--ink-600` | `#4E5852` | Teks sekunder / metadata |

> **Aturan Anti-Lelah Mata:** Ornamen emas & bingkai ganda hanya dipakai pada *hero, kartu sorotan utama, dan elemen kehormatan*. Kartu daftar biasa menggunakan border tipis bersih (`1px solid var(--gold-200)`) agar tetap lega dan tajam di desktop maupun mobile.

## 2. Tipografi (Latin + Arab / Pegon)
| Peran | Font | Catatan |
| --- | --- | --- |
| Display & Judul | `Newsreader` atau `Cormorant Garamond` | Serif editorial berwibawa, tracking rapat |
| UI & Teks Isi | `Plus Jakarta Sans` | Bersih, modern, nyaman dibaca di layar kecil |
| Arab / Pegon (RTL) | `Amiri` (judul/kutipan) & `Scheherazade New` (transkripsi panjang) | Harakat tajam, `line-height` minimal `1.9` |

## 3. Dual-Track: Desktop Web (`1440px`) + Mobile PWA (`390px`)
Setiap gelombang desain **wajib dikerjakan berpasangan** (Desktop Web & Mobile PWA sekaligus) agar pengalaman di web maksimal dan di ponsel benar-benar terasa seperti **aplikasi native**:

### Desktop Web (`1440px`)
- **Menu inti (6 item):** `Beranda` · `Wacana` · `Direktori Ulama` · `Pustaka` *(dropdown: Pustaka Digital, Inventarisasi)* · `Turats Center` · `Store` · *(Tentang/Komunitas: Profil Tim, Kontributor)*
- **Utilitas kanan:** Tombol cari cepat (`⌘K`), `Masuk`, dan `Gabung Kontributor`.

### Mobile PWA (`390px` — App-Like Experience)
- **Top App Bar ringkas:** Logo/judul halaman + tombol cari cepat + notifikasi/profil.
- **Bottom Navigation Bar (5 tab, area jempol):** `Beranda` · `Wacana` · `Ulama` · `Pustaka` · `Menu` *(akses Store, Turats Center, Tim, Kontributor, Akun)*.
- **Safe Area & Touch Target:** Padding `env(safe-area-inset-*)` untuk notch/home bar, semua tombol interaktif minimal `44×44px`.
- **Pola Interaksi Native:** Filter bertingkat & kodikologi memakai **Bottom Sheet**, tabel berubah menjadi **kartu ringkas**, Manuscript Viewer memakai **Tab** (`Scan` | `Transkripsi` | `Tahqiq`), ditambah state **Install PWA**, **Offline Ready**, **Skeleton Loading**, dan **Empty State**.

## 4. Peta 13 Layar Lengkap (Desktop 1440px + Mobile 390px)
| # | Layar | Referensi | Catatan Adaptasi Mobile |
| --- | --- | --- | --- |
| 1 | **Beranda** | `404fbf3a3d33daa0` | Hero ringkas, statistik 2x2, bento jadi stack 1 kolom |
| 2 | **Wacana** (Artikel, Berita, Resensi) | `ed2f92d773680117` | Pill kategori scroll horizontal, grid 1 kolom |
| 3 | **Direktori Ulama Nusantara** | `27e8368ad65d9378` | Cascading filter masuk ke bottom-sheet/drawer |
| 4 | **Detail Biografi Ulama & Sanad** | `6a3c081a9438e95f` | Jaringan sanad scroll horizontal/accordion |
| 5 | **Pustaka Digital** | `496ee2e9d0f042d9` | Filter ringkas + kartu kitab responsif |
| 6 | **Manuscript Viewer (Scholar Edition)** | `66b3a18897a42c87` | Split-screen desktop → **Tab** di mobile (`Scan` / `Transkripsi` / `Tahqiq`) |
| 7 | **Inventarisasi & Kodikologi** | `a1ae7e67758a24bc` | Tabel → kartu kodikologi ringkas di mobile |
| 8 | **Turats Center** | `7b99d7ceef6d7bec` | Layanan 1 kolom, alur khidmah vertikal |
| 9 | **Store (Toko Turats)** | `806c7f6c2160ac63` | Grid 2 kolom di mobile, filter via drawer |
| 10 | **Profil Tim Nahdlatut Turats** | `f5564194767ce5fc` | Susunan grid adaptif 1–2 kolom |
| 11 | **Pendaftaran Kontributor (Wizard 4 Step)** | `6b32f979b4017d08` | Stepper ringkas horizontal di atas form |
| 12 | **Portal / Ruang Kerja Kontributor** | `e0b854ff82f71eba` | KPI 2x2, kartu progres & forum rapi |
| 13 | **Admin Dashboard Multi-User RBAC** | `c4fcb25c8dd27007` | Sidebar collapse ke drawer, tabel scroll aman |

## 5. Workflow Anti-Bias (Desain → Kode)
1. **Stage 1 — Lock Design System & Token:** Finalisasi warna, font, spacing, radius, dan aturan komponen di `DESIGN.md` + FigCraft Page `00 Design System`.
2. **Stage 2 — Wireframe & Core Screens (Batch Kecil):** Kerjakan per gelombang dan wajib review Bos sebelum lanjut:
   - *Gelombang 1 (Wajah Utama):* Beranda + Wacana + Header/Footer (Desktop & Mobile).
   - *Gelombang 2 (Inti Turats):* Direktori Ulama (cascading filter) + Biografi/Sanad + Pustaka Digital + Manuscript Viewer.
   - *Gelombang 3 (Ekosistem):* Inventarisasi + Turats Center + Store + Profil Tim.
   - *Gelombang 4 (Internal & RBAC):* Daftar Kontributor + Ruang Kerja Kontributor + Admin Dashboard RBAC.
3. **Stage 3 — Audit Desain (Anti-Slop & UX):** Cek kontras WCAG AA, kenyamanan mata, konsistensi istilah, state kosong/loading/error, dan responsivitas mobile 390px.
4. **Stage 4 — Kunci Arsitektur Teknis & Keamanan:** Finalisasi stack, database, RBAC backend, proteksi upload, lalu baru masuk ke fase implementasi kode.

## 6. Variasi Visual Anti-Monotoni & Maktabah Reader (Phase 2)
Agar tiap zona produk terasa khas, modern, dan tidak monoton:
- **Portal Publik (Beranda, Wacana, Ulama, Store):** *Warm Heritage Editorial* — Zamrud (`#0C3B2E`), Perkamen (`#F8F3E6`), Emas Antik (`#C29642`), grid bento/asimetris dinamis, micro-interaction halus.
- **Maktabah Kitab Online (`/kitab` & `/kitab/[slug]`):**
  - **Cover Kitab Generatif:** Kaligrafi Arab + bingkai geometris klasik dalam 5 tema disiplin ilmu (`emerald`, `maroon`, `navy`, `leather`, `gold`).
  - **Reader Kertas Putih Modern:** 3 mode baca (*Kertas Putih `#FFFFFF`*, *Krem Kitab `#FAF5E8`*, *Malam `#121916`*), bingkai halaman bernomor juz/halaman (`ج ١ · ص ٤٢`), 3 zona jelas (**Matan Box · Badan Syarah · Garis Pemisah Hasyiyah/Catatan Kaki**), Drawer Fihris RTL, Toggle Harakat, kontrol font (`A-`/`A+`), dan Panel Terjemah AI (Desktop split-screen / Mobile bottom-sheet).
- **Admin CMS & Dynamic RBAC (`/admin`):** *Clean Editorial SaaS* — sidebar zamrud collapsible (Desktop slim / Mobile drawer, tanpa bottom-nav publik), editor Tiptap bebas distraksi, matriks RBAC Parent/Child interaktif.
