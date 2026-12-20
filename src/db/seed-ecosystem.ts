import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as schema from './schema';
import { ULAMA_PROFILES, WACANA_ARTICLES } from '../lib/data/seed-content';
import { STORE_PRODUCTS } from '../lib/data/store-data';
import { MANUSCRIPTS, TEAM_MEMBERS, TURATS_EVENTS } from '../lib/data/turats-data';
import { DEFAULT_SITE_SETTINGS } from '../lib/validators/settings';
import { INITIAL_PUCK_DATA } from '../lib/puck/config';

const SEED_CATEGORIES = [
  { id: 'cat-artikel', slug: 'artikel-filologi', name: 'Artikel & Filologi', type: 'artikel' as const, parentId: null, color: '#14533b', sortOrder: 1 },
  { id: 'cat-berita', slug: 'berita-turats', name: 'Berita Utama', type: 'berita' as const, parentId: null, color: '#1e3a8a', sortOrder: 2 },
  { id: 'cat-resensi', slug: 'resensi-kitab', name: 'Resensi Kitab', type: 'resensi' as const, parentId: null, color: '#9a6b19', sortOrder: 3 },
  { id: 'cat-sanad', slug: 'kajian-sanad', name: 'Kajian Sanad', type: 'kajian_sanad' as const, parentId: null, color: '#7c2d12', sortOrder: 4 },
  { id: 'cat-fikih-nusantara', slug: 'fikih-nusantara', name: 'Fikih Nusantara', type: 'artikel' as const, parentId: 'cat-artikel', color: '#0f766e', sortOrder: 5 },
  { id: 'cat-tasawuf-akhlak', slug: 'tasawuf-akhlak', name: 'Tasawuf & Akhlak', type: 'artikel' as const, parentId: 'cat-artikel', color: '#581c87', sortOrder: 6 },
];

const SEED_TAGS = [
  { id: 'tag-pegon', slug: 'aksara-pegon', name: 'Aksara Pegon' },
  { id: 'tag-sanad', slug: 'sanad-haramain', name: 'Sanad Haramain' },
  { id: 'tag-filologi', slug: 'filologi', name: 'Filologi' },
  { id: 'tag-banten', slug: 'ulama-banten', name: 'Ulama Banten' },
  { id: 'tag-tremas', slug: 'pesantren-tremas', name: 'Pesantren Tremas' },
  { id: 'tag-manuskrip', slug: 'konservasi-naskah', name: 'Konservasi Naskah' },
  { id: 'tag-fikih', slug: 'fikih-syafii', name: 'Fikih Syafi’i' },
  { id: 'tag-tasawuf', slug: 'tasawuf', name: 'Tasawuf' },
];

const EXTRA_POSTS = [
  {
    id: 'post-seed-5',
    slug: 'konservasi-kertas-dluwang',
    categoryId: 'cat-artikel',
    postFormat: 'artikel' as const,
    title: 'Teknik Konservasi Kertas Dluwang Tradisional di Perpustakaan Pesantren',
    excerpt: 'Panduan praktis merawat naskah berbahan kulit kayu saeh (dluwang) dari kelembapan tropis, rayap, dan keasaman tinta.',
    coverKey: '/images/gallery-conservation-desk.jpg',
    publishedAt: new Date('2026-12-10T08:00:00Z'),
    bodyHtml:
      '<h2>Mengenal Karakter Kertas Dluwang</h2><p>Kertas dluwang dibuat dari kulit kayu pohon saeh (<em>Broussonetia papyrifera</em>) yang dipukul hingga rata dan dihaluskan. Seratnya yang panjang menjadikan dluwang sangat kuat dibanding kertas modern.</p><aside data-callout="tahqiq" class="cms-callout-box"><p><strong>Catatan Konservator:</strong> Jangan pernah menempelkan selotip plastik pada sobekan dluwang karena residu lem mempercepat degradasi serat.</p></aside><h2>Langkah Penyimpanan Ideal</h2><ul><li>Simpan pada suhu 20–24°C dengan kelembapan relatif 45–55%.</li><li>Gunakan kotak arsip bebas asam (<em>acid-free archival box</em>).</li><li>Lakukan pembersihan debu permukaan dengan kuas bulu lembut searah serat.</li></ul>',
  },
  {
    id: 'post-seed-6',
    slug: 'iluminasi-zukhruf-mushaf-jawa',
    categoryId: 'cat-artikel',
    postFormat: 'artikel' as const,
    title: 'Estetika Iluminasi Zukhruf pada Mushaf Kuno Pesisir Utara Jawa',
    excerpt: 'Membaca simbol warna emas, biru lapis, dan hijau zamrud pada bingkai pembuka mushaf koleksi abad ke-18.',
    coverKey: '/images/gallery-illumination-detail.jpg',
    publishedAt: new Date('2026-12-08T08:00:00Z'),
    bodyHtml:
      '<h2>Perpaduan Motif Arabesque &amp; Flora Lokal</h2><p>Para mushawwir pesisir utara Jawa seperti Demak, Kudus, dan Cirebon tidak sekadar menyalin ornamen Timur Tengah, melainkan memadukannya dengan sulur teratai dan daun melati lokal.</p><div data-arabic-block="true" lang="ar" dir="rtl" class="cms-arabic-block"><p>إِنَّ اللّٰهَ جَمِيْلٌ يُحِبُّ الْجَمَالَ</p></div><h2>Makna Warna dalam Tradisi Manuskrip</h2><p>Tinta emas melambangkan kemuliaan wahyu, hijau zamrud menandakan keteduhan dan ilmu, sementara biru lapis lazuli menghadirkan kedalaman kontemplatif di awal surat al-Fatihah.</p>',
  },
  {
    id: 'post-seed-7',
    slug: 'panduan-membaca-kitab-gundul-pemula',
    categoryId: 'cat-resensi',
    postFormat: 'resensi' as const,
    title: 'Resensi Kitab Fath al-Qarib: Gerbang Utama Fikih Syafi’iyah di Pesantren',
    excerpt: 'Mengapa syarah ringkas karya Ibnu Qasim al-Ghazzi ini bertahan lebih dari lima abad sebagai kurikulum wajib pesantren Nusantara.',
    coverKey: '/images/gallery-pesantren-study.jpg',
    publishedAt: new Date('2026-12-05T08:00:00Z'),
    meta: {
      rating: 5,
      bookTitle: 'Fath al-Qarib al-Mujib',
      bookAuthor: 'Ibnu Qasim al-Ghazzi',
      bookSlug: 'kitab-t-37648',
      publisher: 'Maktabah Turats Nusantara',
      pageCount: 368,
    },
    bodyHtml:
      '<h2>Metodologi Mamzuj yang Ramah Santri</h2><p>Keunggulan terbesar <em>Fath al-Qarib</em> terletak pada gaya penulisan <em>syarah mamzuj</em>—memadukan lafaz matan <em>Taqrib</em> langsung di dalam kalimat penjelasan tanpa memutus alur logika pembaca.</p><h2>Relevansi dengan Maktabah Digital</h2><p>Kini santri dapat membaca teks ber-harakat maupun gundul lengkap dengan penandaan otomatis lafaz matan pada pembaca kertas putih modern Nahdlatut Turats.</p>',
  },
  {
    id: 'post-seed-8',
    slug: 'perpustakaan-pesantren-abad-19',
    categoryId: 'cat-berita',
    postFormat: 'berita' as const,
    title: 'Kemitraan 18 Pesantren Salaf dalam Gerakan Inventarisasi Kitab Abad ke-19',
    excerpt: 'Kolaborasi lintas provinsi berhasil mendokumentasikan lebih dari 1.200 judul naskah tua beserta katalog kodikologi digitalnya.',
    coverKey: '/images/gallery-library-shelves.jpg',
    publishedAt: new Date('2026-12-02T08:00:00Z'),
    bodyHtml:
      '<h2>Cakupan Pendataan Nasional</h2><p>Tim lapangan Nahdlatut Turats mengunjungi pesantren bersejarah di Banten, Jawa Barat, Jawa Tengah, Jawa Timur, Kalimantan Selatan, dan Aceh sepanjang tahun 2026.</p><h2>Target Digitalisasi 2027</h2><p>Sebanyak 400 naskah prioritas tinggi akan masuk ke Studio Digitalisasi Vision AI untuk ditranskripsi dan ditashih bersama para pengasuh pesantren.</p>',
  },
  {
    id: 'post-seed-9',
    slug: 'pameran-manuskrip-museum-turats',
    categoryId: 'cat-berita',
    postFormat: 'galeri' as const,
    title: 'Sorotan Pameran Turats Center: Merawat Ingatan Kolektif Bangsa',
    excerpt: 'Kumpulan dokumentasi ruang pamer naskah kuno dengan standar pencahayaan rendah dan vitrin bebas kelembapan.',
    coverKey: '/images/gallery-exhibition-hall.jpg',
    publishedAt: new Date('2026-11-28T08:00:00Z'),
    bodyHtml:
      '<h2>Desain Ruang Pamer Ramah Naskah</h2><p>Setiap vitrin dirancang dengan kontrol intensitas cahaya di bawah 50 lux agar pigmen tinta karbon dan rubrikasi merah tetap awet selama pameran berlangsung.</p><h2>Antusiasme Peneliti Muda</h2><p>Lebih dari 2.400 pengunjung dari kalangan mahasiswa, santri, dan sejarawan hadir selama sepekan pembukaan galeri.</p>',
  },
  {
    id: 'post-seed-10',
    slug: 'aksara-pegon-jembatan-bahasa-ibu',
    categoryId: 'cat-fikih-nusantara',
    postFormat: 'opini' as const,
    title: 'Aksara Pegon sebagai Jembatan Keilmuan antara Arab Klasik dan Bahasa Ibu',
    excerpt: 'Refleksi kebudayaan bagaimana para kiai menciptakan sistem fonetik Pegon agar ilmu-ilmu tinggi dapat dipahami masyarakat luas.',
    coverKey: '/images/gallery-pegon-closeup.jpg',
    publishedAt: new Date('2026-11-24T08:00:00Z'),
    bodyHtml:
      '<h2>Kreativitas Fonetik Ulama Nusantara</h2><p>Penambahan tanda titik pada huruf <em>ca</em> (چ), <em>nga</em> (ڠ), <em>pa</em> (ڤ), dan <em>ga</em> (ݢ) membuktikan kedalaman inovasi linguistik ulama Nusantara dalam menyerap tradisi tulisan Islam.</p><h2>Melestarikan Tradisi Makna Gandul</h2><p>Di pesantren, makna gandul menggunakan simbol <em>utawi</em>, <em>iku</em>, dan <em>ing</em> bukan sekadar terjemah, melainkan pelajaran gramatika sintaksis Arab secara simultan.</p>',
  },
];

const ULAMA_RICH_BIOS: Readonly<Record<string, string>> = {
  'kh-hasyim-asyari':
    '<p><strong>KH. Muhammad Hasyim Asy’ari</strong> (14 Februari 1871 – 25 Juli 1947 M) adalah ulama besar, pendidik, dan pahlawan nasional asal Gedang, Jombang, Jawa Timur. Beliau menimba ilmu sejak belia di bawah bimbingan ayah dan kakeknya, lalu mengembara ke sejumlah pesantren terkemuka termasuk Pesantren Bangkalan di bawah asuhan Syaikhona Kholil.</p><p>Pada 1892 M beliau bermukim di Makkah selama tujuh tahun dan memperoleh ijazah sanad <em>Shahih al-Bukhari</em> dari Syaikh Mahfudz at-Tarmasi serta berguru kepada Syaikh Ahmad Khatib al-Minangkabawi dan Syaikh Nawawi al-Bantani. Pada 1899 M beliau mendirikan <strong>Pondok Pesantren Tebuireng</strong> dan pada 1926 M memprakarsai berdirinya <strong>Nahdlatul Ulama</strong>.</p>',
  'syaikh-nawawi-al-bantani':
    '<p><strong>Syaikh Muhammad Nawawi bin Umar al-Bantani</strong> (1813 – 1897 M) lahir di Tanara, Serang, Banten, dan dikenal sebagai <em>Sayyid ‘Ulama al-Hijaz</em>. Beliau menulis lebih dari <strong>115 kitab</strong> berbahasa Arab yang menjadi rujukan utama di Asia Tenggara dan Timur Tengah, di antaranya <em>Tafsir Marah Labid</em>, <em>Kasyifatus Saja</em>, dan <em>Nihayatuz Zain</em>.</p>',
  'syaikh-mahfudz-at-tarmasi':
    '<p><strong>Syaikh Muhammad Mahfudz bin Abdullah at-Tarmasi</strong> (1868 – 1920 M) asal Tremas, Pacitan, dikenal sebagai <em>Musnid al-Dunya</em> di Masjidil Haram Makkah. Karyanya <em>Manhaj Dzawin Nadzar</em> menjadi rujukan utama ilmu musthalah hadis di dunia pesantren.</p>',
};

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di environment (.env).');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    // 1. Find an existing author user (Super Admin or first user)
    const [author] = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).limit(1);
    if (!author) {
      throw new Error(
        'Belum ada user di database. Jalankan `bun run auth:create-admin` atau buka /setup terlebih dahulu.',
      );
    }

    console.log(`[seed-ecosystem] Menggunakan penulis default: ${author.name} (${author.id})`);

    // 2. Enrich author profile if username empty
    await db
      .update(schema.users)
      .set({
        username: 'redaksi-nahdlatut-turats',
        titleRole: 'Tim Redaksi & Pentashih Utama',
        institution: 'Nahdlatut Turats Nusantara',
        bio: 'Meja redaksi resmi Nahdlatut Turats yang mengkurasi kajian filologi, katalog manuskrip, biografi ulama Nusantara, dan rilis Maktabah digital.',
        expertise: ['Filologi Pegon', 'Sanad Haramain', 'Konservasi Naskah', 'Fikih Syafi’iyah'],
        isVerifiedAuthor: true,
        avatarKey: '/images/portrait-ulama-1.jpg',
      })
      .where(eq(schema.users.id, author.id));

    // 3. Categories (Hierarchical)
    console.log('[seed-ecosystem] Menyemai kategori & tag...');
    for (const c of SEED_CATEGORIES) {
      await db.insert(schema.categories).values(c).onConflictDoNothing();
    }
    for (const t of SEED_TAGS) {
      await db.insert(schema.tags).values(t).onConflictDoNothing();
    }

    // 4. Posts (4 seed articles + 6 rich extra articles = 10 total for real pagination!)
    console.log('[seed-ecosystem] Menyemai 10 artikel Wacana, Berita & Resensi...');
    const catByType: Record<string, string> = {
      artikel: 'cat-artikel',
      berita: 'cat-berita',
      resensi: 'cat-resensi',
      kajian_sanad: 'cat-sanad',
    };

    for (let i = 0; i < WACANA_ARTICLES.length; i++) {
      const a = WACANA_ARTICLES[i]!;
      const postId = `post-seed-${i + 1}`;
      const htmlBody = [
        `<div data-arabic-block="true" lang="ar" dir="rtl" class="cms-arabic-block"><p>${a.arabicQuote}</p></div>`,
        `<p><em>“${a.arabicQuoteTranslation}”</em></p>`,
        ...a.sections.map(
          (sec) =>
            `<h2>${sec.heading}</h2>${sec.paragraphs.map((p) => `<p>${p}</p>`).join('')}`,
        ),
      ].join('');

      await db
        .insert(schema.posts)
        .values({
          id: postId,
          slug: a.slug,
          categoryId: catByType[a.category] ?? 'cat-artikel',
          authorId: author.id,
          title: a.title,
          excerpt: a.excerpt,
          postFormat: a.category === 'resensi' ? 'resensi' : a.category,
          bodyHtml: htmlBody,
          coverKey: a.imagePath,
          isFeatured: Boolean(a.featured),
          status: 'published',
          meta: a.category === 'resensi' ? { rating: 5, bookTitle: 'Kasyifatus Saja', bookAuthor: 'Syaikh Nawawi al-Bantani', bookSlug: 'kasyifatus-saja' } : {},
          publishedAt: new Date(`${a.publishedAt}T08:00:00Z`),
        })
        .onConflictDoNothing();

      await db
        .insert(schema.postCategories)
        .values({
          id: `pc-${postId}`,
          postId,
          categoryId: catByType[a.category] ?? 'cat-artikel',
          isPrimary: true,
        })
        .onConflictDoNothing();

      await db
        .insert(schema.postTags)
        .values({ id: `pt-${postId}-1`, postId, tagId: SEED_TAGS[i % SEED_TAGS.length]!.id })
        .onConflictDoNothing();
    }

    for (const ep of EXTRA_POSTS) {
      await db
        .insert(schema.posts)
        .values({
          id: ep.id,
          slug: ep.slug,
          categoryId: ep.categoryId,
          authorId: author.id,
          title: ep.title,
          excerpt: ep.excerpt,
          postFormat: ep.postFormat,
          bodyHtml: ep.bodyHtml,
          coverKey: ep.coverKey,
          isFeatured: false,
          status: 'published',
          meta: ep.meta ?? {},
          publishedAt: ep.publishedAt,
        })
        .onConflictDoNothing();

      await db
        .insert(schema.postCategories)
        .values({ id: `pc-${ep.id}`, postId: ep.id, categoryId: ep.categoryId, isPrimary: true })
        .onConflictDoNothing();
    }

    // 5. Pages (Editorial + Visual Puck)
    console.log('[seed-ecosystem] Menyemai Laman Statis (Editorial & Visual Puck)...');
    await db
      .insert(schema.pages)
      .values([
        {
          id: 'page-tentang-kami',
          slug: 'tentang-kami',
          title: 'Tentang Nahdlatut Turats',
          editorMode: 'visual',
          bodyHtml: '<p></p>',
          bodyJson: INITIAL_PUCK_DATA as unknown as Record<string, unknown>,
          status: 'published',
          template: 'landing',
          authorId: author.id,
          publishedAt: new Date(),
        },
        {
          id: 'page-kebijakan-privasi',
          slug: 'kebijakan-privasi',
          title: 'Kebijakan Privasi & Perlindungan Data',
          editorMode: 'editorial',
          bodyHtml:
            '<h2>Komitmen Perlindungan Data</h2><p>Nahdlatut Turats menghormati privasi seluruh pembaca, peneliti, dan kontributor. Data akun dan sesi dilindungi enkripsi serta tidak pernah diperjualbelikan kepada pihak ketiga.</p><h2>Penggunaan Kuki &amp; Keamanan</h2><p>Kuki sesi digunakan secara eksklusif untuk autentikasi aman (HttpOnly &amp; SameSite).</p>',
          bodyJson: {},
          status: 'published',
          template: 'legal',
          authorId: author.id,
          publishedAt: new Date(),
        },
      ])
      .onConflictDoNothing();

    // 6. Ulama & Works
    console.log('[seed-ecosystem] Menyemai Direktori Ulama & Karya...');
    for (let i = 0; i < ULAMA_PROFILES.length; i++) {
      const u = ULAMA_PROFILES[i]!;
      const ulamaId = `ulama-${u.slug}`;
      await db
        .insert(schema.ulama)
        .values({
          id: ulamaId,
          slug: u.slug,
          fullName: u.fullName,
          arabicName: u.arabicName,
          epithet: u.epithet,
          birthYear: u.birthYear,
          deathYear: u.deathYear,
          century: Math.ceil(u.deathYear / 100),
          hijriSpan: u.yearsLabel,
          indexLetterLatin: u.fullName.charAt(0).toUpperCase(),
          pesantrenName: u.pesantren,
          primaryFields: [...u.fields],
          bioHtml: ULAMA_RICH_BIOS[u.slug] ?? `<p>${u.summary}</p>`,
          portraitKey: u.portrait,
          isFeatured: i < 3,
        })
        .onConflictDoNothing();

      for (let wi = 0; wi < u.works.length; wi++) {
        const w = u.works[wi]!;
        await db
          .insert(schema.ulamaWorks)
          .values({
            id: `work-${u.slug}-${wi + 1}`,
            ulamaId,
            titleLatin: w.title,
            field: u.fields[0] ?? 'Fikih',
            summary: w.note,
            workType: 'kitab_cetak',
            yearWritten: w.tag,
          })
          .onConflictDoNothing();
      }
    }

    // 7. Manuscripts (Inventarisasi Kodikologi)
    console.log('[seed-ecosystem] Menyemai Inventaris Manuskrip...');
    for (const m of MANUSCRIPTS) {
      const mId = `mns-${m.slug}`;
      await db
        .insert(schema.manuscripts)
        .values({
          id: mId,
          inventoryCode: m.inventoryCode,
          slug: m.slug,
          title: m.title,
          arabicTitle: m.arabicTitle,
          collectionOwner: m.collectionOwner,
          scriptType: m.script,
          material: m.material,
          dimensions: m.dimensions,
          inkNotes: m.inkNotes,
          colophon: m.colophon,
          physicalCondition: m.condition,
          status: m.status,
          totalPages: m.totalPages,
          coverKey: m.coverImage,
        })
        .onConflictDoNothing();

      for (const line of m.sampleLines) {
        await db
          .insert(schema.manuscriptPages)
          .values({
            id: `mp-${m.slug}-${line.line}`,
            manuscriptId: mId,
            pageNumber: line.line,
            imageKey: m.coverImage,
            transcriptionArab: line.arab,
            transliterationLatin: line.latin,
            translationId: line.translation,
            tahqiqNote: m.tahqiqNote,
          })
          .onConflictDoNothing();
      }
    }

    // 8. Events (Agenda)
    console.log('[seed-ecosystem] Menyemai Agenda & Turats Center...');
    for (const ev of TURATS_EVENTS) {
      await db
        .insert(schema.events)
        .values({
          id: `ev-${ev.slug}`,
          slug: ev.slug,
          title: ev.title,
          type: ev.type,
          startAt: new Date(`${ev.startDateIso}T09:00:00Z`),
          description: ev.description,
          location: ev.location,
          quota: 100,
          registeredCount: 38,
          isOpen: true,
        })
        .onConflictDoNothing();
    }

    // 9. Team Members
    console.log('[seed-ecosystem] Menyemai Tim Nahdlatut Turats...');
    for (let i = 0; i < TEAM_MEMBERS.length; i++) {
      const tm = TEAM_MEMBERS[i]!;
      await db
        .insert(schema.teamMembers)
        .values({
          id: `team-seed-${i + 1}`,
          name: tm.name,
          roleTitle: tm.roleTitle,
          division: tm.division === 'penasihat' ? 'Dewan Penasihat' : 'Tim Pengurus & Redaksi',
          photoKey: tm.portrait,
          sortOrder: i + 1,
          isActive: true,
        })
        .onConflictDoNothing();
    }

    // 10. Store Products & Sample Order
    console.log('[seed-ecosystem] Menyemai Produk Store & Contoh Pesanan...');
    for (const p of STORE_PRODUCTS) {
      await db
        .insert(schema.products)
        .values({
          id: `prod-${p.slug}`,
          slug: p.slug,
          title: p.title,
          category: p.category,
          description: p.description,
          price: p.basePrice,
          stock: 25,
          weightGrams: 650,
          isPublished: true,
          variants: p.variants.map((v) => ({ label: v.label, price: v.price, stock: 12 })),
          coverKey: '/images/card-kitab.jpg',
        })
        .onConflictDoNothing();
    }

    const sampleOrderId = 'order-seed-001';
    await db
      .insert(schema.orders)
      .values({
        id: sampleOrderId,
        orderCode: 'NT-ORD-2026-0001',
        customerName: 'Ahmad Fauzi',
        customerEmail: 'ahmad.fauzi@contoh.id',
        customerPhone: '081234567890',
        shippingAddress: 'Jl. Pesantren No. 12, Jombang, Jawa Timur',
        courierName: 'JNE REG',
        totalAmount: 345000,
        paymentStatus: 'paid',
        shippingStatus: 'packed',
      })
      .onConflictDoNothing();

    await db
      .insert(schema.orderItems)
      .values({
        id: 'oi-seed-001',
        orderId: sampleOrderId,
        productId: 'prod-tafsir-marah-labid',
        variantLabel: 'Hardcover 2 Jilid',
        quantity: 1,
        unitPrice: 345000,
      })
      .onConflictDoNothing();

    // 11. Contributor Applications
    console.log('[seed-ecosystem] Menyemai Contoh Pendaftaran Kontributor...');
    await db
      .insert(schema.contributorApplications)
      .values([
        {
          id: 'capp-seed-1',
          fullName: 'Ustadz Muhammad Rizqi',
          email: 'rizqi@pesantren.id',
          phone: '081345678901',
          expertise: ['Filologi Pegon', 'Fikih Syafi’iyah'],
          scriptsReadable: ['Arab', 'Pegon Jawa'],
          affiliation: 'PP. Al-Anwar Sarang, Rembang',
          focusRegion: 'Jawa Tengah',
          motivation: 'Ingin membantu digitalisasi 15 naskah syarah fikih koleksi pesantren.',
          status: 'pending',
        },
        {
          id: 'capp-seed-2',
          fullName: 'Siti Nurhaliza, M.Hum.',
          email: 'siti.nurhaliza@kampus.ac.id',
          phone: '085678901234',
          expertise: ['Kodikologi Melayu Jawi'],
          scriptsReadable: ['Arab', 'Melayu Jawi'],
          affiliation: 'Fakultas Adab & Humaniora',
          focusRegion: 'Kalimantan Selatan',
          motivation: 'Fokus penelitian pada perbandingan naskah Sabilal Muhtadin.',
          status: 'approved',
        },
      ])
      .onConflictDoNothing();

    // 12. Media Assets (Gallery & Built-ins)
    console.log('[seed-ecosystem] Menyemai Pustaka Media Awal...');
    const seedMedia = [
      { id: 'media-seed-hero', r2Key: 'images/hero-manuscript.jpg', url: '/images/hero-manuscript.jpg', fileName: 'hero-manuscript.jpg', altText: 'Manuskrip klasik beriluminasi emas', sizeBytes: 638000 },
      { id: 'media-seed-card', r2Key: 'images/card-kitab.jpg', url: '/images/card-kitab.jpg', fileName: 'card-kitab.jpg', altText: 'Lembar kitab klasik bercatatan tepi', sizeBytes: 640000 },
      { id: 'media-seed-pegon', r2Key: 'images/gallery-pegon-closeup.jpg', url: '/images/gallery-pegon-closeup.jpg', fileName: 'gallery-pegon-closeup.jpg', altText: 'Kaligrafi Pegon & kertas dluwang', sizeBytes: 148000 },
      { id: 'media-seed-cons', r2Key: 'images/gallery-conservation-desk.jpg', url: '/images/gallery-conservation-desk.jpg', fileName: 'gallery-conservation-desk.jpg', altText: 'Meja konservasi manuskrip', sizeBytes: 126000 },
      { id: 'media-seed-lib', r2Key: 'images/gallery-library-shelves.jpg', url: '/images/gallery-library-shelves.jpg', fileName: 'gallery-library-shelves.jpg', altText: 'Ruang pustaka riset khazanah', sizeBytes: 198000 },
      { id: 'media-seed-illum', r2Key: 'images/gallery-illumination-detail.jpg', url: '/images/gallery-illumination-detail.jpg', fileName: 'gallery-illumination-detail.jpg', altText: 'Ornamen zukhruf pembuka mushaf', sizeBytes: 217000 },
      { id: 'media-seed-exh', r2Key: 'images/gallery-exhibition-hall.jpg', url: '/images/gallery-exhibition-hall.jpg', fileName: 'gallery-exhibition-hall.jpg', altText: 'Galeri pameran manuskrip', sizeBytes: 87000 },
      { id: 'media-seed-study', r2Key: 'images/gallery-pesantren-study.jpg', url: '/images/gallery-pesantren-study.jpg', fileName: 'gallery-pesantren-study.jpg', altText: 'Rehal kayu jati & qalam', sizeBytes: 126000 },
    ];
    for (const m of seedMedia) {
      await db
        .insert(schema.mediaAssets)
        .values({
          ...m,
          mimeType: 'image/jpeg',
          storageDriver: 'builtin',
          uploadedBy: author.id,
        })
        .onConflictDoNothing();
    }

    // 13. Default Site Settings & Storage Config
    console.log('[seed-ecosystem] Menyemai site_settings & storage_configs default...');
    const settingsEntries: [string, Record<string, unknown>, string][] = [
      ['general', DEFAULT_SITE_SETTINGS.general as Record<string, unknown>, 'Identitas situs, kontak, sosial media, dan footer.'],
      ['home', DEFAULT_SITE_SETTINGS.home as Record<string, unknown>, 'Konfigurasi hero, visibilitas seksi, dan slider kitab beranda.'],
      ['wacana', DEFAULT_SITE_SETTINGS.wacana as Record<string, unknown>, 'Tata letak, jumlah per halaman, dan opsi tampilan /wacana.'],
      ['appearance', DEFAULT_SITE_SETTINGS.appearance as Record<string, unknown>, 'Default tema warna, preset font, dan skala ukuran tulisan.'],
      ['seo', DEFAULT_SITE_SETTINGS.seo as Record<string, unknown>, 'Canonical URL, OG image, analitik, dan mode pemeliharaan.'],
    ];

    for (const [key, value, description] of settingsEntries) {
      await db
        .insert(schema.siteSettings)
        .values({ key, value, description, updatedBy: author.id })
        .onConflictDoNothing();
    }

    await db
      .insert(schema.storageConfigs)
      .values({
        id: 'default',
        activeDriver: 'local',
        webpQuality: 84,
        maxUploadMb: 15,
        autoFallbackLocal: true,
        updatedBy: author.id,
      })
      .onConflictDoNothing();

    console.log('[seed-ecosystem] SELESAI! Seluruh modul admin & publik kini memiliki data lengkap.');
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[seed-ecosystem] gagal:', err);
  process.exit(1);
});
