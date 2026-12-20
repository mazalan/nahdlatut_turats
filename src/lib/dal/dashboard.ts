import 'server-only';
import { count, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  contributorApplications,
  digitizationProjects,
  events,
  maktabahBooks,
  manuscripts,
  orders,
  posts,
  products,
  ulama,
  users,
} from '@/db/schema';
import { MAKTABAH_CATEGORIES, MAKTABAH_RUMPUN } from '@/lib/maktabah/categories';

export interface DashboardMetrics {
  source: 'database' | 'fallback';
  totalKitab: number;
  totalDigitizeProjects: number;
  totalUlama: number;
  totalPosts: number;
  publishedPosts: number;
  totalManuscripts: number;
  pendingContributors: number;
  totalProducts: number;
  totalOrders: number;
  paidRevenue: number;
  totalEvents: number;
  totalUsers: number;
  rumpunBreakdown: { name: string; total: number }[];
  postStatusBreakdown: { name: string; value: number; tone: 'emerald' | 'gold' | 'sky' | 'neutral' }[];
}

export async function getExecutiveDashboardMetrics(): Promise<DashboardMetrics> {
  try {
    const [
      kitabCount,
      digCount,
      ulamaCount,
      postCount,
      postPubCount,
      msCount,
      pendingContribCount,
      productCount,
      orderAgg,
      eventCount,
      userCount,
      catCounts,
      postByStatus,
    ] = await Promise.all([
      db.select({ total: count() }).from(maktabahBooks),
      db.select({ total: count() }).from(digitizationProjects),
      db.select({ total: count() }).from(ulama),
      db.select({ total: count() }).from(posts),
      db.select({ total: count() }).from(posts).where(eq(posts.status, 'published')),
      db.select({ total: count() }).from(manuscripts),
      db
        .select({ total: count() })
        .from(contributorApplications)
        .where(eq(contributorApplications.status, 'pending')),
      db.select({ total: count() }).from(products),
      db
        .select({
          totalOrders: count(),
          paidRevenue: sql<number>`coalesce(sum(case when ${orders.paymentStatus} = 'paid' then ${orders.totalAmount} else 0 end), 0)::int`,
        })
        .from(orders),
      db.select({ total: count() }).from(events),
      db.select({ total: count() }).from(users),
      db
        .select({
          categoryId: maktabahBooks.categoryId,
          total: sql<number>`count(*)::int`,
        })
        .from(maktabahBooks)
        .groupBy(maktabahBooks.categoryId),
      db
        .select({
          status: posts.status,
          total: sql<number>`count(*)::int`,
        })
        .from(posts)
        .groupBy(posts.status),
    ]);

    const catToShamela = new Map(MAKTABAH_CATEGORIES.map((c) => [c.id, c.shamelaCategoryId]));
    const rumpunMap = new Map<string, number>();
    for (const r of MAKTABAH_RUMPUN) rumpunMap.set(r.id, 0);

    for (const row of catCounts) {
      const sid = catToShamela.get(row.categoryId);
      if (sid === undefined) continue;
      const r = MAKTABAH_RUMPUN.find((item) => item.categoryIds.includes(sid));
      if (r) {
        rumpunMap.set(r.id, (rumpunMap.get(r.id) ?? 0) + Number(row.total));
      }
    }

    const rumpunBreakdown = MAKTABAH_RUMPUN.map((r) => ({
      name: r.label.split(' ')[0] ?? r.label,
      total: rumpunMap.get(r.id) ?? 0,
    }));

    const statusCounts = new Map(postByStatus.map((s) => [s.status, Number(s.total)]));
    const postStatusBreakdown: DashboardMetrics['postStatusBreakdown'] = [
      { name: 'Terbit', value: statusCounts.get('published') ?? 0, tone: 'emerald' },
      { name: 'Kurasi', value: statusCounts.get('review') ?? 0, tone: 'gold' },
      { name: 'Draf', value: statusCounts.get('draft') ?? 0, tone: 'sky' },
      {
        name: 'Lainnya',
        value: (statusCounts.get('revision') ?? 0) + (statusCounts.get('scheduled') ?? 0),
        tone: 'neutral',
      },
    ];

    return {
      source: 'database',
      totalKitab: Number(kitabCount[0]?.total ?? 0),
      totalDigitizeProjects: Number(digCount[0]?.total ?? 0),
      totalUlama: Number(ulamaCount[0]?.total ?? 0),
      totalPosts: Number(postCount[0]?.total ?? 0),
      publishedPosts: Number(postPubCount[0]?.total ?? 0),
      totalManuscripts: Number(msCount[0]?.total ?? 0),
      pendingContributors: Number(pendingContribCount[0]?.total ?? 0),
      totalProducts: Number(productCount[0]?.total ?? 0),
      totalOrders: Number(orderAgg[0]?.totalOrders ?? 0),
      paidRevenue: Number(orderAgg[0]?.paidRevenue ?? 0),
      totalEvents: Number(eventCount[0]?.total ?? 0),
      totalUsers: Number(userCount[0]?.total ?? 0),
      rumpunBreakdown,
      postStatusBreakdown,
    };
  } catch {
    return {
      source: 'fallback',
      totalKitab: 0,
      totalDigitizeProjects: 0,
      totalUlama: 0,
      totalPosts: 0,
      publishedPosts: 0,
      totalManuscripts: 0,
      pendingContributors: 0,
      totalProducts: 0,
      totalOrders: 0,
      paidRevenue: 0,
      totalEvents: 0,
      totalUsers: 0,
      rumpunBreakdown: MAKTABAH_RUMPUN.map((r) => ({
        name: r.label.split(' ')[0] ?? r.label,
        total: 0,
      })),
      postStatusBreakdown: [],
    };
  }
}
