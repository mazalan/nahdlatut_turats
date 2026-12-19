# Arsitektur Awal & Standar Keamanan Siber

Dokumen ini menjadi baseline keamanan sejak hari pertama agar website tidak hanya keren secara visual, tetapi juga tangguh menghadapi eksploitasi web modern.

## 1. Pemetaan Modul Sistem
- **CMS & Editorial:** Artikel, Berita, Kategori/Tag, Biografi Tokoh, Resensi, Profil Tim.
- **Turats & Perpustakaan:** Turats Center, Perpus Digital (akses dokumen/PDF), Perpus Inventarisasi (kode unik, lokasi rak/lembaga, kondisi fisik, histori peminjaman/akses).
- **Direktori Ulama Nusantara:** Data relasional wilayah Indonesia (Provinsi → Kab/Kota → Kecamatan → Desa/Kelurahan) dengan indexing cepat.
- **Store:** Katalog produk, stok, harga, order, dan status pengiriman/pembayaran.
- **Kontributor & Komunitas:** Pendaftaran, verifikasi, status tulisan (Draft → Review → Revisi → Terbit).
- **Admin & RBAC:** Multi-user, manajemen role/permission granular, audit log aktivitas.

## 2. Skema Awal RBAC Bertingkat
| Role | Lingkup Akses Utama |
| --- | --- |
| **Super Admin** | Kontrol penuh sistem, manajemen role/permission, konfigurasi keamanan, audit log |
| **Admin / Pengurus** | Kelola pengguna non-superadmin, pengaturan konten, laporan & statistik |
| **Editor / Redaksi** | Review, edit, setujui/tolak, dan terbitkan artikel/berita/biografi/resensi |
| **Pustakawan / Arsiparis** | Kelola Perpus Digital, Inventarisasi Nahdlatut Turats, dan Direktori Ulama |
| **Admin Store** | Kelola produk, stok, promo, dan pesanan toko |
| **Kontributor** | Buat & kelola draf tulisan miliknya sendiri, lihat status kurasi (tidak bisa publish langsung) |

## 3. Baseline Cyber Security (Anti-Eksploitasi Web)
- **Autentikasi & Sesi:** Password hashing kuat (Argon2id/bcrypt), dukungan MFA/2FA untuk akun admin/editor, session/token berumur pendek + rotasi, cookie `HttpOnly`, `Secure`, `SameSite`.
- **Otorisasi Ketat (Anti-IDOR / Broken Access Control):** Pemeriksaan permission wajib dilakukan di sisi server (backend) pada setiap endpoint, bukan hanya menyembunyikan tombol di UI.
- **Proteksi OWASP Top 10:**
  - *SQL Injection:* Wajib parameterized query / ORM.
  - *XSS:* Sanitisasi ketat untuk rich-text editor (terutama HTML/Arab), output escaping, dan header **Content Security Policy (CSP)**.
  - *CSRF:* Token CSRF atau proteksi origin/SameSite untuk setiap aksi perubahan data.
  - *Rate Limiting & Anti-Bot:* Pembatasan percobaan login, pendaftaran kontributor, komentar/form publik, dan pencarian berat.
- **Keamanan Upload File (Kritis untuk Perpus Digital & Kontributor):** Validasi MIME type + magic bytes (bukan hanya ekstensi), batasi ukuran, rename file acak (UUID), simpan di object storage terpisah (tidak bisa dieksekusi sebagai script), scan malware bila memungkinkan.
- **Audit Log & Backup:** Catat setiap aksi penting (login admin, ubah role, hapus data, terbit/ubah inventaris) dan backup database + dokumen terenkripsi secara berkala.
- **Hardening Infrastruktur:** HTTPS wajib (HSTS), security headers lengkap, pemisahan environment (dev/staging/prod), manajemen secret yang aman (tidak masuk git).
