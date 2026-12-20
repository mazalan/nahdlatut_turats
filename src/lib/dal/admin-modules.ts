import 'server-only';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  contributorApplications,
  events,
  manuscripts,
  orderItems,
  orders,
  posts,
  postTags,
  products,
  tags,
  teamMembers,
  ulama,
  type ProductVariant,
} from '@/db/schema';

export type DataSource = 'database' | 'fallback';

export interface AdminManuscriptRow {
  id: string;
  inventoryCode: string;
  slug: string;
  title: string;
  arabicTitle: string | null;
  authorUlamaId: string | null;
  authorName: string | null;
  collectionOwner: string;
  scriptType: 'pegon' | 'arab' | 'jawi' | 'carakan';
  material: string;
  dimensions: string | null;
  inkNotes: string | null;
  colophon: string | null;
  physicalCondition: string;
  status: 'pending' | 'verified' | 'restoration' | 'digital';
  accessLevel: 'public' | 'researcher';
  totalPages: number;
  coverKey: string | null;
  updatedAt: string;
}

export interface UlamaOption {
  id: string;
  fullName: string;
}

export async function getAdminManuscripts(): Promise<{
  source: DataSource;
  items: AdminManuscriptRow[];
  ulamaOptions: UlamaOption[];
}> {
  try {
    const [rows, ulamaRows] = await Promise.all([
      db
        .select({
          id: manuscripts.id,
          inventoryCode: manuscripts.inventoryCode,
          slug: manuscripts.slug,
          title: manuscripts.title,
          arabicTitle: manuscripts.arabicTitle,
          authorUlamaId: manuscripts.authorUlamaId,
          authorName: ulama.fullName,
          collectionOwner: manuscripts.collectionOwner,
          scriptType: manuscripts.scriptType,
          material: manuscripts.material,
          dimensions: manuscripts.dimensions,
          inkNotes: manuscripts.inkNotes,
          colophon: manuscripts.colophon,
          physicalCondition: manuscripts.physicalCondition,
          status: manuscripts.status,
          accessLevel: manuscripts.accessLevel,
          totalPages: manuscripts.totalPages,
          coverKey: manuscripts.coverKey,
          updatedAt: manuscripts.updatedAt,
        })
        .from(manuscripts)
        .leftJoin(ulama, eq(manuscripts.authorUlamaId, ulama.id))
        .orderBy(desc(manuscripts.updatedAt))
        .limit(300),
      db
        .select({ id: ulama.id, fullName: ulama.fullName })
        .from(ulama)
        .orderBy(asc(ulama.fullName))
        .limit(300),
    ]);

    return {
      source: 'database',
      items: rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() })),
      ulamaOptions: ulamaRows,
    };
  } catch {
    return {
      source: 'fallback',
      items: [],
      ulamaOptions: [],
    };
  }
}

export interface AdminProductRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string | null;
  isbn: string | null;
  price: number;
  stock: number;
  weightGrams: number;
  isPublished: boolean;
  variants: ProductVariant[];
  coverKey: string | null;
  updatedAt: string;
}

export async function getAdminProducts(): Promise<{
  source: DataSource;
  items: AdminProductRow[];
}> {
  try {
    const rows = await db
      .select({
        id: products.id,
        slug: products.slug,
        title: products.title,
        category: products.category,
        description: products.description,
        isbn: products.isbn,
        price: products.price,
        stock: products.stock,
        weightGrams: products.weightGrams,
        isPublished: products.isPublished,
        variants: products.variants,
        coverKey: products.coverKey,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .orderBy(desc(products.updatedAt))
      .limit(300);

    return {
      source: 'database',
      items: rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() })),
    };
  } catch {
    return { source: 'fallback', items: [] };
  }
}

export interface AdminOrderItemRow {
  id: string;
  productTitle: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrderRow {
  id: string;
  orderCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  shippingAddress: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  notes: string | null;
  totalAmount: number;
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  shippingStatus: 'pending' | 'packed' | 'shipped' | 'delivered';
  createdAt: string;
  items: AdminOrderItemRow[];
}

export async function getAdminOrders(): Promise<{
  source: DataSource;
  items: AdminOrderRow[];
}> {
  try {
    const orderRows = await db
      .select({
        id: orders.id,
        orderCode: orders.orderCode,
        customerName: orders.customerName,
        customerEmail: orders.customerEmail,
        customerPhone: orders.customerPhone,
        shippingAddress: orders.shippingAddress,
        courierName: orders.courierName,
        trackingNumber: orders.trackingNumber,
        notes: orders.notes,
        totalAmount: orders.totalAmount,
        paymentStatus: orders.paymentStatus,
        shippingStatus: orders.shippingStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .orderBy(desc(orders.createdAt))
      .limit(300);

    // Anti-N+1 batch fetch for order items
    const orderIds = orderRows.map((o) => o.id);
    const itemsMap = new Map<string, AdminOrderItemRow[]>();
    if (orderIds.length > 0) {
      const itemRows = await db
        .select({
          id: orderItems.id,
          orderId: orderItems.orderId,
          productTitle: products.title,
          variantLabel: orderItems.variantLabel,
          quantity: orderItems.quantity,
          unitPrice: orderItems.unitPrice,
        })
        .from(orderItems)
        .innerJoin(products, eq(orderItems.productId, products.id))
        .where(inArray(orderItems.orderId, orderIds));

      for (const it of itemRows) {
        const list = itemsMap.get(it.orderId) ?? [];
        list.push({
          id: it.id,
          productTitle: it.productTitle,
          variantLabel: it.variantLabel,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        });
        itemsMap.set(it.orderId, list);
      }
    }

    return {
      source: 'database',
      items: orderRows.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
        items: itemsMap.get(o.id) ?? [],
      })),
    };
  } catch {
    return { source: 'fallback', items: [] };
  }
}

export interface AdminContributorAppRow {
  id: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  expertise: string[];
  scriptsReadable: string[];
  affiliation: string;
  focusRegion: string | null;
  motivation: string;
  sampleFileKey: string | null;
  status: 'pending' | 'review' | 'approved' | 'rejected';
  reviewerNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export async function getAdminContributorApplications(): Promise<{
  source: DataSource;
  items: AdminContributorAppRow[];
}> {
  try {
    const rows = await db
      .select({
        id: contributorApplications.id,
        userId: contributorApplications.userId,
        fullName: contributorApplications.fullName,
        email: contributorApplications.email,
        phone: contributorApplications.phone,
        expertise: contributorApplications.expertise,
        scriptsReadable: contributorApplications.scriptsReadable,
        affiliation: contributorApplications.affiliation,
        focusRegion: contributorApplications.focusRegion,
        motivation: contributorApplications.motivation,
        sampleFileKey: contributorApplications.sampleFileKey,
        status: contributorApplications.status,
        reviewerNote: contributorApplications.reviewerNote,
        reviewedAt: contributorApplications.reviewedAt,
        createdAt: contributorApplications.createdAt,
      })
      .from(contributorApplications)
      .orderBy(desc(contributorApplications.createdAt))
      .limit(300);

    return {
      source: 'database',
      items: rows.map((r) => ({
        ...r,
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return { source: 'fallback', items: [] };
  }
}

export interface AdminEventRow {
  id: string;
  slug: string;
  title: string;
  type: 'webinar' | 'workshop' | 'festival';
  startAt: string;
  endAt: string | null;
  location: string;
  speakerNames: string | null;
  description: string | null;
  registrationUrl: string | null;
  coverKey: string | null;
  quota: number;
  registeredCount: number;
  isOpen: boolean;
}

export async function getAdminEvents(): Promise<{
  source: DataSource;
  items: AdminEventRow[];
}> {
  try {
    const rows = await db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        type: events.type,
        startAt: events.startAt,
        endAt: events.endAt,
        location: events.location,
        speakerNames: events.speakerNames,
        description: events.description,
        registrationUrl: events.registrationUrl,
        coverKey: events.coverKey,
        quota: events.quota,
        registeredCount: events.registeredCount,
        isOpen: events.isOpen,
      })
      .from(events)
      .orderBy(desc(events.startAt))
      .limit(300);

    return {
      source: 'database',
      items: rows.map((r) => ({
        ...r,
        startAt: r.startAt.toISOString(),
        endAt: r.endAt ? r.endAt.toISOString() : null,
      })),
    };
  } catch {
    return { source: 'fallback', items: [] };
  }
}

export interface AdminCategoryRow {
  id: string;
  slug: string;
  name: string;
  type: 'artikel' | 'berita' | 'resensi' | 'kajian_sanad';
  description: string | null;
  postCount: number;
}

export interface AdminTagRow {
  id: string;
  slug: string;
  name: string;
  usageCount: number;
}

export async function getAdminCategoriesAndTags(): Promise<{
  source: DataSource;
  categories: AdminCategoryRow[];
  tags: AdminTagRow[];
}> {
  try {
    const [catRows, tagRows] = await Promise.all([
      db
        .select({
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          type: categories.type,
          description: categories.description,
          postCount: sql<number>`count(${posts.id})::int`,
        })
        .from(categories)
        .leftJoin(posts, eq(posts.categoryId, categories.id))
        .groupBy(categories.id)
        .orderBy(asc(categories.name)),
      db
        .select({
          id: tags.id,
          slug: tags.slug,
          name: tags.name,
          usageCount: sql<number>`count(${postTags.postId})::int`,
        })
        .from(tags)
        .leftJoin(postTags, eq(postTags.tagId, tags.id))
        .groupBy(tags.id)
        .orderBy(asc(tags.name)),
    ]);

    return {
      source: 'database',
      categories: catRows,
      tags: tagRows,
    };
  } catch {
    return { source: 'fallback', categories: [], tags: [] };
  }
}

export interface AdminTeamMemberRow {
  id: string;
  name: string;
  roleTitle: string;
  division: string;
  bio: string | null;
  email: string | null;
  photoKey: string | null;
  sortOrder: number;
  isActive: boolean;
}

export async function getAdminTeamMembers(): Promise<{
  source: DataSource;
  items: AdminTeamMemberRow[];
}> {
  try {
    const rows = await db
      .select({
        id: teamMembers.id,
        name: teamMembers.name,
        roleTitle: teamMembers.roleTitle,
        division: teamMembers.division,
        bio: teamMembers.bio,
        email: teamMembers.email,
        photoKey: teamMembers.photoKey,
        sortOrder: teamMembers.sortOrder,
        isActive: teamMembers.isActive,
      })
      .from(teamMembers)
      .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.name));

    return { source: 'database', items: rows };
  } catch {
    return { source: 'fallback', items: [] };
  }
}
