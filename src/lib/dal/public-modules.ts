import 'server-only';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  districts,
  events,
  manuscripts,
  products,
  provinces,
  regencies,
  teamMembers,
  ulama,
  ulamaWorks,
} from '@/db/schema';
import { ULAMA_PROFILES, type UlamaProfile } from '@/lib/data/seed-content';
import { STORE_PRODUCTS, type StoreProduct } from '@/lib/data/store-data';
import {
  MANUSCRIPTS,
  TEAM_MEMBERS,
  TURATS_EVENTS,
  type ManuscriptRecord,
  type TeamMemberItem,
  type TuratsEvent,
} from '@/lib/data/turats-data';

const SCRIPT_LABEL: Readonly<Record<'pegon' | 'arab' | 'jawi' | 'carakan', string>> = {
  pegon: 'Pegon Jawa',
  arab: 'Arab Klasik',
  jawi: 'Melayu Jawi',
  carakan: 'Carakan / Jawa',
};

const STATUS_LABEL: Readonly<
  Record<'pending' | 'verified' | 'restoration' | 'digital', string>
> = {
  pending: 'Menunggu',
  verified: 'Terverifikasi',
  restoration: 'Dalam Restorasi',
  digital: 'Terverifikasi · Digital',
};

const PRODUCT_THEMES: readonly StoreProduct['theme'][] = ['green', 'brown', 'cream', 'navy'];

export async function getPublicManuscripts(): Promise<ManuscriptRecord[]> {
  try {
    const rows = await db
      .select({
        slug: manuscripts.slug,
        inventoryCode: manuscripts.inventoryCode,
        title: manuscripts.title,
        arabicTitle: manuscripts.arabicTitle,
        collectionOwner: manuscripts.collectionOwner,
        scriptType: manuscripts.scriptType,
        material: manuscripts.material,
        dimensions: manuscripts.dimensions,
        inkNotes: manuscripts.inkNotes,
        colophon: manuscripts.colophon,
        physicalCondition: manuscripts.physicalCondition,
        status: manuscripts.status,
        totalPages: manuscripts.totalPages,
        coverKey: manuscripts.coverKey,
      })
      .from(manuscripts)
      .orderBy(desc(manuscripts.updatedAt))
      .limit(100);

    if (rows.length === 0) return [...MANUSCRIPTS];

    return rows.map((r) => ({
      slug: r.slug,
      inventoryCode: r.inventoryCode,
      title: r.title,
      arabicTitle: r.arabicTitle ?? r.title,
      authorName: r.collectionOwner,
      collectionOwner: r.collectionOwner,
      script: r.scriptType === 'carakan' ? 'jawi' : r.scriptType,
      scriptLabel: SCRIPT_LABEL[r.scriptType],
      material: r.material,
      dimensions: r.dimensions ?? '—',
      inkNotes: r.inkNotes ?? '—',
      colophon: r.colophon ?? '—',
      condition: r.physicalCondition,
      status: r.status,
      statusLabel: STATUS_LABEL[r.status],
      totalPages: r.totalPages,
      coverImage:
        r.coverKey && (r.coverKey.startsWith('/') || r.coverKey.startsWith('https://'))
          ? r.coverKey
          : '/images/card-kitab.jpg',
      summary: `${r.title} (${r.inventoryCode}) — koleksi ${r.collectionOwner}.`,
      sanadChain: r.collectionOwner,
      tahqiqNote: r.colophon ?? 'Dalam proses pentashihan kodikologi.',
      sampleLines: [],
    }));
  } catch {
    return [...MANUSCRIPTS];
  }
}

export async function getPublicStoreProducts(): Promise<StoreProduct[]> {
  try {
    const rows = await db
      .select({
        slug: products.slug,
        title: products.title,
        category: products.category,
        description: products.description,
        price: products.price,
        stock: products.stock,
        variants: products.variants,
      })
      .from(products)
      .where(eq(products.isPublished, true))
      .orderBy(desc(products.updatedAt))
      .limit(100);

    if (rows.length === 0) return [...STORE_PRODUCTS];

    return rows.map((r, idx) => ({
      slug: r.slug,
      title: r.title,
      arabicTitle: r.title,
      subtitle: r.category,
      badge: r.stock > 0 ? 'Tersedia' : 'Pre-Order',
      category: r.category,
      author: 'Nahdlatut Turats',
      basePrice: r.price,
      inStock: r.stock > 0,
      theme: PRODUCT_THEMES[idx % PRODUCT_THEMES.length] ?? 'green',
      pages: r.variants.length > 0 ? `${r.variants.length} varian` : 'Edisi Standar',
      description: r.description ?? `${r.title} — terbitan resmi Nahdlatut Turats.`,
      variants:
        r.variants.length > 0
          ? r.variants.map((v) => ({ label: v.label, price: v.price }))
          : [{ label: 'Edisi Standar', price: r.price }],
    }));
  } catch {
    return [...STORE_PRODUCTS];
  }
}

export async function getPublicEvents(): Promise<TuratsEvent[]> {
  try {
    const rows = await db
      .select({
        slug: events.slug,
        title: events.title,
        type: events.type,
        startAt: events.startAt,
        location: events.location,
        description: events.description,
        quota: events.quota,
        registeredCount: events.registeredCount,
        isOpen: events.isOpen,
      })
      .from(events)
      .orderBy(asc(events.startAt))
      .limit(100);

    if (rows.length === 0) return [...TURATS_EVENTS];

    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      type: r.type,
      startDateIso: r.startAt.toISOString(),
      dateLabel: r.startAt.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      location: r.location,
      quotaNote: r.isOpen
        ? r.quota > 0
          ? `Kuota ${r.registeredCount}/${r.quota}`
          : 'Pendaftaran Terbuka'
        : 'Ditutup',
      description: r.description ?? `${r.title} — diselenggarakan oleh Turats Center.`,
    }));
  } catch {
    return [...TURATS_EVENTS];
  }
}

export interface PublicUlamaDetail extends UlamaProfile {
  bioHtml: string | null;
}

const DEFAULT_ULAMA_BIOS: Readonly<Record<string, string>> = {
  'kh-hasyim-asyari':
    '<p><strong>KH. Muhammad Hasyim Asy’ari</strong> (14 Februari 1871 – 25 Juli 1947 M) adalah ulama besar, pendidik, dan pahlawan nasional asal Gedang, Jombang, Jawa Timur. Beliau menimba ilmu sejak belia di bawah bimbingan ayah dan kakeknya, lalu mengembara ke sejumlah pesantren terkemuka Nusantara termasuk Pesantren Siwalan Panji dan Bangkalan di bawah asuhan Syaikhona Kholil.</p><p>Pada 1892 M beliau bermukim di Makkah selama tujuh tahun dan memperoleh ijazah sanad <em>Shahih al-Bukhari</em> dari Syaikh Mahfudz at-Tarmasi serta berguru kepada Syaikh Ahmad Khatib al-Minangkabawi dan Syaikh Nawawi al-Bantani. Sekembalinya ke tanah air pada 1899 M, beliau mendirikan <strong>Pondok Pesantren Tebuireng</strong> yang kelak menjadi episentrum tradisi kajian hadis dan lahirnya banyak pemimpin pesantren besar di Indonesia.</p><p>Pada 31 Januari 1926 M beliau memprakarsai berdirinya <strong>Nahdlatul Ulama</strong> sekaligus menulis karya-karya fundamental seperti <em>Adabul ‘Alim wal Muta’allim</em> dan <em>Risalah Ahlis Sunnah wal Jama’ah</em>. Pada 1945 M beliau mengeluarkan <em>Resolusi Jihad</em> yang menggerakkan santri dan rakyat mempertahankan kemerdekaan Republik Indonesia.</p>',
  'syaikh-nawawi-al-bantani':
    '<p><strong>Syaikh Muhammad Nawawi bin Umar al-Bantani</strong> (1813 – 1897 M) lahir di Tanara, Serang, Banten, dan dikenal luas di dunia Islam sebagai <em>Sayyid ‘Ulama al-Hijaz</em>. Sejak muda beliau menuntut ilmu di Makkah dan bermukim di sana hingga akhir hayatnya sebagai pengajar utama di Masjidil Haram.</p><p>Keproduktifannya luar biasa: beliau menulis lebih dari <strong>115 kitab</strong> berbahasa Arab yang mencakup tafsir, fikih Syafi’iyah, tauhid, tasawuf, nahwu, dan sejarah Nabi. Di antara karya paling berpengaruhnya adalah <em>Tafsir Marah Labid</em> (al-Munir), <em>Kasyifatus Saja</em>, dan <em>Nihayatuz Zain</em> yang dicetak ulang terus-menerus di Makkah, Kairo, dan Indonesia.</p><p>Murid-murid beliau kelak membentuk jejaring keilmuan pesantren terbesar di Asia Tenggara, termasuk KH. Hasyim Asy’ari, Syaikhona Kholil Bangkalan, dan KH. Sholeh Darat.</p>',
  'syaikh-mahfudz-at-tarmasi':
    '<p><strong>Syaikh Muhammad Mahfudz bin Abdullah at-Tarmasi</strong> (1868 – 1920 M) lahir di Tremas, Pacitan, Jawa Timur. Beliau diakui sebagai <em>Musnid al-Dunya</em> berkat kedalaman penguasaan sanad hadis dan disiplin ilmu <em>qira’at</em> di Masjidil Haram, Makkah.</p><p>Karya monumentalnya <em>Manhaj Dzawin Nadzar</em> menjadi rujukan utama ilmu musthalah hadis di dunia pesantren, sementara <em>Hasyiyah at-Tarmasi</em> atas <em>al-Minhaj al-Qawim</em> menjadi salah satu syarah fikih Syafi’iyah terluas yang ditulis ulama Nusantara.</p>',
};

export async function getPublicUlamaList(): Promise<UlamaProfile[]> {
  try {
    const rows = await db
      .select({
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        epithet: ulama.epithet,
        birthYear: ulama.birthYear,
        deathYear: ulama.deathYear,
        hijriSpan: ulama.hijriSpan,
        pesantrenName: ulama.pesantrenName,
        primaryFields: ulama.primaryFields,
        bioHtml: ulama.bioHtml,
        portraitKey: ulama.portraitKey,
        provinceName: provinces.name,
        regencyName: regencies.name,
        districtName: districts.name,
      })
      .from(ulama)
      .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
      .leftJoin(regencies, eq(ulama.regencyId, regencies.id))
      .leftJoin(districts, eq(ulama.districtId, districts.id))
      .orderBy(desc(ulama.isFeatured), asc(ulama.fullName))
      .limit(200);

    if (rows.length === 0) return [...ULAMA_PROFILES];

    return rows.map((r, i) => {
      const seedMatch = ULAMA_PROFILES.find((u) => u.slug === r.slug);
      const plainSummary = r.bioHtml
        ? r.bioHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220)
        : (seedMatch?.summary ?? `${r.fullName} — ulama Nusantara.`);
      const yearsLabel =
        r.birthYear || r.deathYear
          ? `${r.birthYear ?? '?'} – ${r.deathYear ?? '?'} M`
          : (r.hijriSpan ?? seedMatch?.yearsLabel ?? '—');

      return {
        slug: r.slug,
        fullName: r.fullName,
        arabicName: r.arabicName ?? seedMatch?.arabicName ?? r.fullName,
        epithet: r.epithet ?? seedMatch?.epithet ?? 'Ulama Nusantara',
        yearsLabel,
        birthYear: r.birthYear ?? seedMatch?.birthYear ?? 1850,
        deathYear: r.deathYear ?? seedMatch?.deathYear ?? 1920,
        province: r.provinceName ?? seedMatch?.province ?? 'Indonesia',
        regency: r.regencyName ?? seedMatch?.regency ?? '—',
        district: r.districtName ?? seedMatch?.district ?? '—',
        pesantren: r.pesantrenName ?? seedMatch?.pesantren ?? 'Pesantren Nusantara',
        fields:
          Array.isArray(r.primaryFields) && r.primaryFields.length > 0
            ? r.primaryFields
            : (seedMatch?.fields ?? ['Fikih', 'Turats']),
        portrait:
          r.portraitKey && (r.portraitKey.startsWith('/') || r.portraitKey.startsWith('https://'))
            ? r.portraitKey
            : (seedMatch?.portrait ?? `/images/portrait-ulama-${(i % 3) + 1}.jpg`),
        summary: plainSummary,
        works: seedMatch?.works ?? [],
        teachers: seedMatch?.teachers ?? [],
        students: seedMatch?.students ?? [],
        timeline: seedMatch?.timeline ?? [],
      };
    });
  } catch {
    return [...ULAMA_PROFILES];
  }
}

export async function getPublicUlamaBySlug(slug: string): Promise<PublicUlamaDetail | null> {
  const seedMatch = ULAMA_PROFILES.find((u) => u.slug === slug);

  try {
    const [row] = await db
      .select({
        id: ulama.id,
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        epithet: ulama.epithet,
        birthYear: ulama.birthYear,
        deathYear: ulama.deathYear,
        hijriSpan: ulama.hijriSpan,
        pesantrenName: ulama.pesantrenName,
        primaryFields: ulama.primaryFields,
        bioHtml: ulama.bioHtml,
        portraitKey: ulama.portraitKey,
        provinceName: provinces.name,
        regencyName: regencies.name,
        districtName: districts.name,
      })
      .from(ulama)
      .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
      .leftJoin(regencies, eq(ulama.regencyId, regencies.id))
      .leftJoin(districts, eq(ulama.districtId, districts.id))
      .where(eq(ulama.slug, slug))
      .limit(1);

    if (row) {
      const worksRows = await db
        .select({
          title: ulamaWorks.titleLatin,
          summary: ulamaWorks.summary,
          workType: ulamaWorks.workType,
          yearWritten: ulamaWorks.yearWritten,
        })
        .from(ulamaWorks)
        .where(eq(ulamaWorks.ulamaId, row.id))
        .limit(30)
        .catch(() => []);

      const plainSummary = row.bioHtml
        ? row.bioHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220)
        : (seedMatch?.summary ?? `${row.fullName} — ulama Nusantara.`);

      return {
        slug: row.slug,
        fullName: row.fullName,
        arabicName: row.arabicName ?? seedMatch?.arabicName ?? row.fullName,
        epithet: row.epithet ?? seedMatch?.epithet ?? 'Ulama Nusantara',
        yearsLabel:
          row.birthYear || row.deathYear
            ? `${row.birthYear ?? '?'} – ${row.deathYear ?? '?'} M`
            : (row.hijriSpan ?? seedMatch?.yearsLabel ?? '—'),
        birthYear: row.birthYear ?? seedMatch?.birthYear ?? 1850,
        deathYear: row.deathYear ?? seedMatch?.deathYear ?? 1920,
        province: row.provinceName ?? seedMatch?.province ?? 'Indonesia',
        regency: row.regencyName ?? seedMatch?.regency ?? '—',
        district: row.districtName ?? seedMatch?.district ?? '—',
        pesantren: row.pesantrenName ?? seedMatch?.pesantren ?? 'Pesantren Nusantara',
        fields:
          Array.isArray(row.primaryFields) && row.primaryFields.length > 0
            ? row.primaryFields
            : (seedMatch?.fields ?? ['Fikih', 'Turats']),
        portrait:
          row.portraitKey && (row.portraitKey.startsWith('/') || row.portraitKey.startsWith('https://'))
            ? row.portraitKey
            : (seedMatch?.portrait ?? '/images/portrait-ulama-2.jpg'),
        summary: plainSummary,
        bioHtml: row.bioHtml?.trim() ? row.bioHtml : (DEFAULT_ULAMA_BIOS[row.slug] ?? null),
        works:
          worksRows.length > 0
            ? worksRows.map((w) => ({
                title: w.title,
                note: w.summary ?? w.workType.replace('_', ' '),
                tag: w.yearWritten ?? w.workType.replace('_', ' '),
              }))
            : (seedMatch?.works ?? []),
        teachers: seedMatch?.teachers ?? [],
        students: seedMatch?.students ?? [],
        timeline: seedMatch?.timeline ?? [],
      };
    }
  } catch {
    // Graceful fallback to seed profile
  }

  if (!seedMatch) return null;
  return {
    ...seedMatch,
    bioHtml:
      DEFAULT_ULAMA_BIOS[seedMatch.slug] ??
      `<p>${seedMatch.summary}</p><p>Beliau dikenal luas di bidang ${seedMatch.fields.join(', ')} dan berkiprah di ${seedMatch.pesantren}, ${seedMatch.regency}, ${seedMatch.province} (${seedMatch.yearsLabel}).</p>`,
  };
}

export async function getPublicTeamMembers(): Promise<TeamMemberItem[]> {
  try {
    const rows = await db
      .select({
        name: teamMembers.name,
        roleTitle: teamMembers.roleTitle,
        division: teamMembers.division,
        photoKey: teamMembers.photoKey,
      })
      .from(teamMembers)
      .where(eq(teamMembers.isActive, true))
      .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.name))
      .limit(100);

    if (rows.length === 0) return [...TEAM_MEMBERS];

    return rows.map((r) => ({
      name: r.name,
      roleTitle: r.roleTitle,
      division: /penasihat|mustasyar/i.test(r.division) ? 'penasihat' : 'pengurus',
      portrait:
        r.photoKey && (r.photoKey.startsWith('/') || r.photoKey.startsWith('https://'))
          ? r.photoKey
          : '/images/portrait-ulama-1.jpg',
    }));
  } catch {
    return [...TEAM_MEMBERS];
  }
}
