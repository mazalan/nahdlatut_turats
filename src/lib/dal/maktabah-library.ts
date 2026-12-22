import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, or } from 'drizzle-orm';
import { db } from '@/db';
import {
  maktabahAnnotations,
  maktabahBookmarks,
  maktabahBooks,
  maktabahCategories,
  maktabahUserLibrary,
} from '@/db/schema';
import type { EditionCode } from '@/lib/maktabah/editions';
import type { HighlightColor } from '@/lib/validators/maktabah-library';

export interface UserLibraryBookItem {
  bookId: string;
  slug: string;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  categoryId: string;
  categoryNameId: string;
  coverTheme: 'emerald' | 'maroon' | 'navy' | 'leather' | 'gold';
  totalPages: number;
  totalVolumes: number;
  isFavorite: boolean;
  isDownloaded: boolean;
  preferredEdition: EditionCode;
  lastVolumeNumber: number;
  lastPageNumber: number;
  downloadedAt: string | null;
  lastReadAt: string | null;
}

export interface UserBookmarkItem {
  id: string;
  bookId: string;
  editionCode: EditionCode;
  volumeNumber: number;
  pageNumber: number;
  label: string;
  excerptAr: string;
  createdAt: string;
}

export interface UserAnnotationItem {
  id: string;
  bookId: string;
  editionCode: EditionCode;
  volumeNumber: number;
  pageNumber: number;
  selectedTextAr: string;
  highlightColor: HighlightColor;
  noteText: string;
  createdAt: string;
}

export interface UserBookReaderState {
  isFavorite: boolean;
  isDownloaded: boolean;
  preferredEdition: EditionCode;
  lastVolumeNumber: number;
  lastPageNumber: number;
  bookmarks: UserBookmarkItem[];
  annotations: UserAnnotationItem[];
}

function toEditionCode(val: string): EditionCode {
  return val === 'cet1' || val === 'cet3' ? val : 'cet2';
}

function toHighlightColor(val: string): HighlightColor {
  return val === 'green' || val === 'blue' || val === 'red' ? val : 'yellow';
}

export async function getUserLibraryBooks(userId: string): Promise<UserLibraryBookItem[]> {
  const rows = await db
    .select({
      bookId: maktabahBooks.id,
      slug: maktabahBooks.slug,
      titleAr: maktabahBooks.titleAr,
      titleLatin: maktabahBooks.titleLatin,
      authorNameAr: maktabahBooks.authorNameAr,
      authorNameLatin: maktabahBooks.authorNameLatin,
      categoryId: maktabahBooks.categoryId,
      categoryNameId: maktabahCategories.nameId,
      coverTheme: maktabahCategories.coverTheme,
      totalPages: maktabahBooks.totalPages,
      totalVolumes: maktabahBooks.totalVolumes,
      isFavorite: maktabahUserLibrary.isFavorite,
      isDownloaded: maktabahUserLibrary.isDownloaded,
      preferredEdition: maktabahUserLibrary.preferredEdition,
      lastVolumeNumber: maktabahUserLibrary.lastVolumeNumber,
      lastPageNumber: maktabahUserLibrary.lastPageNumber,
      downloadedAt: maktabahUserLibrary.downloadedAt,
      lastReadAt: maktabahUserLibrary.lastReadAt,
    })
    .from(maktabahUserLibrary)
    .innerJoin(maktabahBooks, eq(maktabahUserLibrary.bookId, maktabahBooks.id))
    .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
    .where(
      and(
        eq(maktabahUserLibrary.userId, userId),
        or(eq(maktabahUserLibrary.isDownloaded, true), eq(maktabahUserLibrary.isFavorite, true)),
      ),
    )
    .orderBy(desc(maktabahUserLibrary.updatedAt))
    .limit(100);

  return rows.map((r) => ({
    ...r,
    preferredEdition: toEditionCode(r.preferredEdition),
    downloadedAt: r.downloadedAt ? r.downloadedAt.toISOString() : null,
    lastReadAt: r.lastReadAt ? r.lastReadAt.toISOString() : null,
  }));
}

export async function getUserBookReaderState(
  userId: string,
  bookId: string,
): Promise<UserBookReaderState> {
  const [libRows, bmRows, annRows] = await Promise.all([
    db
      .select()
      .from(maktabahUserLibrary)
      .where(and(eq(maktabahUserLibrary.userId, userId), eq(maktabahUserLibrary.bookId, bookId)))
      .limit(1),
    db
      .select()
      .from(maktabahBookmarks)
      .where(and(eq(maktabahBookmarks.userId, userId), eq(maktabahBookmarks.bookId, bookId)))
      .orderBy(desc(maktabahBookmarks.createdAt))
      .limit(200),
    db
      .select()
      .from(maktabahAnnotations)
      .where(and(eq(maktabahAnnotations.userId, userId), eq(maktabahAnnotations.bookId, bookId)))
      .orderBy(desc(maktabahAnnotations.createdAt))
      .limit(300),
  ]);

  const lib = libRows[0];

  return {
    isFavorite: lib?.isFavorite ?? false,
    isDownloaded: lib?.isDownloaded ?? false,
    preferredEdition: toEditionCode(lib?.preferredEdition ?? 'cet2'),
    lastVolumeNumber: lib?.lastVolumeNumber ?? 1,
    lastPageNumber: lib?.lastPageNumber ?? 1,
    bookmarks: bmRows.map((b) => ({
      id: b.id,
      bookId: b.bookId,
      editionCode: toEditionCode(b.editionCode),
      volumeNumber: b.volumeNumber,
      pageNumber: b.pageNumber,
      label: b.label,
      excerptAr: b.excerptAr,
      createdAt: b.createdAt.toISOString(),
    })),
    annotations: annRows.map((a) => ({
      id: a.id,
      bookId: a.bookId,
      editionCode: toEditionCode(a.editionCode),
      volumeNumber: a.volumeNumber,
      pageNumber: a.pageNumber,
      selectedTextAr: a.selectedTextAr,
      highlightColor: toHighlightColor(a.highlightColor),
      noteText: a.noteText,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function upsertUserLibraryState(
  userId: string,
  input: {
    bookId: string;
    action: 'favorite' | 'download' | 'progress' | 'edition';
    value?: boolean;
    editionCode?: EditionCode;
    volumeNumber?: number;
    pageNumber?: number;
  },
): Promise<{ isFavorite: boolean; isDownloaded: boolean; preferredEdition: EditionCode }> {
  const [existing] = await db
    .select()
    .from(maktabahUserLibrary)
    .where(and(eq(maktabahUserLibrary.userId, userId), eq(maktabahUserLibrary.bookId, input.bookId)))
    .limit(1);

  const now = new Date();
  const nextFavorite =
    input.action === 'favorite' ? Boolean(input.value) : (existing?.isFavorite ?? false);
  const nextDownloaded =
    input.action === 'download' ? Boolean(input.value) : (existing?.isDownloaded ?? false);
  const nextEdition: EditionCode =
    input.action === 'edition' && input.editionCode
      ? input.editionCode
      : toEditionCode(existing?.preferredEdition ?? 'cet2');
  const nextVol = input.volumeNumber ?? existing?.lastVolumeNumber ?? 1;
  const nextPage = input.pageNumber ?? existing?.lastPageNumber ?? 1;

  if (existing) {
    await db
      .update(maktabahUserLibrary)
      .set({
        isFavorite: nextFavorite,
        isDownloaded: nextDownloaded,
        preferredEdition: nextEdition,
        lastVolumeNumber: nextVol,
        lastPageNumber: nextPage,
        downloadedAt:
          input.action === 'download'
            ? nextDownloaded
              ? now
              : null
            : existing.downloadedAt,
        lastReadAt: input.action === 'progress' ? now : existing.lastReadAt,
        updatedAt: now,
      })
      .where(and(eq(maktabahUserLibrary.id, existing.id), eq(maktabahUserLibrary.userId, userId)));
  } else {
    await db.insert(maktabahUserLibrary).values({
      id: `ulib-${randomUUID()}`,
      userId,
      bookId: input.bookId,
      isFavorite: nextFavorite,
      isDownloaded: nextDownloaded,
      preferredEdition: nextEdition,
      lastVolumeNumber: nextVol,
      lastPageNumber: nextPage,
      downloadedAt: nextDownloaded ? now : null,
      lastReadAt: input.action === 'progress' ? now : null,
      updatedAt: now,
    });
  }

  return { isFavorite: nextFavorite, isDownloaded: nextDownloaded, preferredEdition: nextEdition };
}

export async function addUserBookmark(
  userId: string,
  input: {
    bookId: string;
    editionCode: EditionCode;
    volumeNumber: number;
    pageNumber: number;
    label: string;
    excerptAr: string;
  },
): Promise<UserBookmarkItem> {
  const id = `mbm-${randomUUID()}`;
  await db
    .insert(maktabahBookmarks)
    .values({
      id,
      userId,
      bookId: input.bookId,
      editionCode: input.editionCode,
      volumeNumber: input.volumeNumber,
      pageNumber: input.pageNumber,
      label: input.label,
      excerptAr: input.excerptAr,
    })
    .onConflictDoUpdate({
      target: [
        maktabahBookmarks.userId,
        maktabahBookmarks.bookId,
        maktabahBookmarks.editionCode,
        maktabahBookmarks.volumeNumber,
        maktabahBookmarks.pageNumber,
      ],
      set: { label: input.label, excerptAr: input.excerptAr },
    });

  const [saved] = await db
    .select()
    .from(maktabahBookmarks)
    .where(
      and(
        eq(maktabahBookmarks.userId, userId),
        eq(maktabahBookmarks.bookId, input.bookId),
        eq(maktabahBookmarks.editionCode, input.editionCode),
        eq(maktabahBookmarks.volumeNumber, input.volumeNumber),
        eq(maktabahBookmarks.pageNumber, input.pageNumber),
      ),
    )
    .limit(1);

  return {
    id: saved?.id ?? id,
    bookId: input.bookId,
    editionCode: input.editionCode,
    volumeNumber: input.volumeNumber,
    pageNumber: input.pageNumber,
    label: saved?.label ?? input.label,
    excerptAr: saved?.excerptAr ?? input.excerptAr,
    createdAt: (saved?.createdAt ?? new Date()).toISOString(),
  };
}

export async function deleteUserBookmark(userId: string, bookmarkId: string): Promise<boolean> {
  const deleted = await db
    .delete(maktabahBookmarks)
    .where(and(eq(maktabahBookmarks.id, bookmarkId), eq(maktabahBookmarks.userId, userId)))
    .returning({ id: maktabahBookmarks.id });
  return deleted.length > 0;
}

export async function addUserAnnotation(
  userId: string,
  input: {
    bookId: string;
    editionCode: EditionCode;
    volumeNumber: number;
    pageNumber: number;
    selectedTextAr: string;
    highlightColor: HighlightColor;
    noteText: string;
  },
): Promise<UserAnnotationItem> {
  const id = `mann-${randomUUID()}`;
  const now = new Date();
  await db.insert(maktabahAnnotations).values({
    id,
    userId,
    bookId: input.bookId,
    editionCode: input.editionCode,
    volumeNumber: input.volumeNumber,
    pageNumber: input.pageNumber,
    selectedTextAr: input.selectedTextAr,
    highlightColor: input.highlightColor,
    noteText: input.noteText,
    createdAt: now,
    updatedAt: now,
  });

  return {
    id,
    bookId: input.bookId,
    editionCode: input.editionCode,
    volumeNumber: input.volumeNumber,
    pageNumber: input.pageNumber,
    selectedTextAr: input.selectedTextAr,
    highlightColor: input.highlightColor,
    noteText: input.noteText,
    createdAt: now.toISOString(),
  };
}

export async function updateUserAnnotation(
  userId: string,
  input: { id: string; highlightColor?: HighlightColor; noteText?: string },
): Promise<boolean> {
  const updated = await db
    .update(maktabahAnnotations)
    .set({
      ...(input.highlightColor ? { highlightColor: input.highlightColor } : {}),
      ...(typeof input.noteText === 'string' ? { noteText: input.noteText } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(maktabahAnnotations.id, input.id), eq(maktabahAnnotations.userId, userId)))
    .returning({ id: maktabahAnnotations.id });
  return updated.length > 0;
}

export async function deleteUserAnnotation(userId: string, annotationId: string): Promise<boolean> {
  const deleted = await db
    .delete(maktabahAnnotations)
    .where(and(eq(maktabahAnnotations.id, annotationId), eq(maktabahAnnotations.userId, userId)))
    .returning({ id: maktabahAnnotations.id });
  return deleted.length > 0;
}
