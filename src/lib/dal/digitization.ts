import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  digitizationPages,
  digitizationProjects,
  maktabahBooks,
  maktabahCategories,
} from '@/db/schema';

export interface DigitizationProjectSummary {
  id: string;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  categoryId: string;
  categoryNameId: string;
  scriptType: 'arab' | 'pegon' | 'jawi';
  editionInfo: string | null;
  status: 'draft' | 'processing' | 'reviewing' | 'published';
  totalPages: number;
  processedPages: number;
  reviewedPages: number;
  publishedBookId: string | null;
  publishedBookSlug: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DigitizationPageRow {
  id: string;
  projectId: string;
  pageNumber: number;
  imageR2Key: string;
  imageUrl: string;
  status: 'queued' | 'processing' | 'ocr_done' | 'reviewed' | 'failed';
  headingAr: string | null;
  matanAr: string | null;
  syarahAr: string | null;
  footnotesAr: string | null;
  uncertainWords: string[];
  ocrModelUsed: string | null;
  errorMessage: string | null;
  updatedAt: string;
}

export async function listDigitizationProjects(): Promise<{
  isDatabaseLive: boolean;
  projects: DigitizationProjectSummary[];
}> {
  try {
    const rows = await db
      .select({
        id: digitizationProjects.id,
        titleAr: digitizationProjects.titleAr,
        titleLatin: digitizationProjects.titleLatin,
        authorNameAr: digitizationProjects.authorNameAr,
        authorNameLatin: digitizationProjects.authorNameLatin,
        categoryId: digitizationProjects.categoryId,
        categoryNameId: maktabahCategories.nameId,
        scriptType: digitizationProjects.scriptType,
        editionInfo: digitizationProjects.editionInfo,
        status: digitizationProjects.status,
        totalPages: digitizationProjects.totalPages,
        processedPages: digitizationProjects.processedPages,
        reviewedPages: digitizationProjects.reviewedPages,
        publishedBookId: digitizationProjects.publishedBookId,
        publishedBookSlug: maktabahBooks.slug,
        createdAt: digitizationProjects.createdAt,
        updatedAt: digitizationProjects.updatedAt,
      })
      .from(digitizationProjects)
      .innerJoin(maktabahCategories, eq(digitizationProjects.categoryId, maktabahCategories.id))
      .leftJoin(maktabahBooks, eq(digitizationProjects.publishedBookId, maktabahBooks.id))
      .orderBy(desc(digitizationProjects.updatedAt))
      .limit(100);

    return {
      isDatabaseLive: true,
      projects: rows.map((r) => ({
        ...r,
        publishedBookSlug: r.publishedBookSlug ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  } catch {
    return { isDatabaseLive: false, projects: [] };
  }
}

export async function getDigitizationProjectWithPages(projectId: string): Promise<{
  project: DigitizationProjectSummary;
  pages: DigitizationPageRow[];
} | null> {
  try {
    const [projectRows, pageRows] = await Promise.all([
      db
        .select({
          id: digitizationProjects.id,
          titleAr: digitizationProjects.titleAr,
          titleLatin: digitizationProjects.titleLatin,
          authorNameAr: digitizationProjects.authorNameAr,
          authorNameLatin: digitizationProjects.authorNameLatin,
          categoryId: digitizationProjects.categoryId,
          categoryNameId: maktabahCategories.nameId,
          scriptType: digitizationProjects.scriptType,
          editionInfo: digitizationProjects.editionInfo,
          status: digitizationProjects.status,
          totalPages: digitizationProjects.totalPages,
          processedPages: digitizationProjects.processedPages,
          reviewedPages: digitizationProjects.reviewedPages,
          publishedBookId: digitizationProjects.publishedBookId,
          publishedBookSlug: maktabahBooks.slug,
          createdAt: digitizationProjects.createdAt,
          updatedAt: digitizationProjects.updatedAt,
        })
        .from(digitizationProjects)
        .innerJoin(maktabahCategories, eq(digitizationProjects.categoryId, maktabahCategories.id))
        .leftJoin(maktabahBooks, eq(digitizationProjects.publishedBookId, maktabahBooks.id))
        .where(eq(digitizationProjects.id, projectId))
        .limit(1),
      db
        .select({
          id: digitizationPages.id,
          projectId: digitizationPages.projectId,
          pageNumber: digitizationPages.pageNumber,
          imageR2Key: digitizationPages.imageR2Key,
          imageUrl: digitizationPages.imageUrl,
          status: digitizationPages.status,
          headingAr: digitizationPages.headingAr,
          matanAr: digitizationPages.matanAr,
          syarahAr: digitizationPages.syarahAr,
          footnotesAr: digitizationPages.footnotesAr,
          uncertainWords: digitizationPages.uncertainWords,
          ocrModelUsed: digitizationPages.ocrModelUsed,
          errorMessage: digitizationPages.errorMessage,
          updatedAt: digitizationPages.updatedAt,
        })
        .from(digitizationPages)
        .where(eq(digitizationPages.projectId, projectId))
        .orderBy(asc(digitizationPages.pageNumber)),
    ]);

    const project = projectRows[0];
    if (!project) return null;

    return {
      project: {
        ...project,
        publishedBookSlug: project.publishedBookSlug ?? null,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      },
      pages: pageRows.map((p) => ({
        ...p,
        uncertainWords: Array.isArray(p.uncertainWords) ? p.uncertainWords : [],
        updatedAt: p.updatedAt.toISOString(),
      })),
    };
  } catch {
    return null;
  }
}

export async function recalculateProjectCounters(projectId: string): Promise<{
  totalPages: number;
  processedPages: number;
  reviewedPages: number;
}> {
  const [agg] = await db
    .select({
      totalPages: sql<number>`count(*)::int`,
      processedPages: sql<number>`count(*) filter (where ${digitizationPages.status} in ('ocr_done', 'reviewed'))::int`,
      reviewedPages: sql<number>`count(*) filter (where ${digitizationPages.status} = 'reviewed')::int`,
    })
    .from(digitizationPages)
    .where(eq(digitizationPages.projectId, projectId));

  const totalPages = Number(agg?.totalPages ?? 0);
  const processedPages = Number(agg?.processedPages ?? 0);
  const reviewedPages = Number(agg?.reviewedPages ?? 0);

  const [existingProj] = await db
    .select({ status: digitizationProjects.status })
    .from(digitizationProjects)
    .where(eq(digitizationProjects.id, projectId))
    .limit(1);

  const nextStatus =
    existingProj?.status === 'published'
      ? 'published'
      : processedPages > 0
        ? 'reviewing'
        : 'draft';

  await db
    .update(digitizationProjects)
    .set({
      totalPages,
      processedPages,
      reviewedPages,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(digitizationProjects.id, projectId));

  return { totalPages, processedPages, reviewedPages };
}
