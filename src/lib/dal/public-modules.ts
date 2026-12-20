import 'server-only';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { events, manuscripts, products, teamMembers } from '@/db/schema';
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
