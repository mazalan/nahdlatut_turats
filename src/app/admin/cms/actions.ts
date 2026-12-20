'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { mediaAssets, pages, postRevisions, posts, postTags, tags } from '@/db/schema';
import { getExistingTagsBySlugs } from '@/lib/dal/cms';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { sanitizeRichText } from '@/lib/sanitize';
import { deleteR2Object } from '@/lib/storage/r2';
import { pageSaveSchema, postSaveSchema, slugifyTitle } from '@/lib/validators/cms';

export interface CmsActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

function mapError(err: unknown): CmsActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login terlebih dahulu.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.',
  };
}

export async function savePostAction(raw: unknown): Promise<CmsActionResult> {
  try {
    const parsed = postSaveSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data artikel tidak valid.' };
    }

    const isUpdate = Boolean(parsed.data.id);
    const wantsPublish = parsed.data.status === 'published' || parsed.data.status === 'scheduled';
    const actor = await requireMenuPermission(
      'posts',
      wantsPublish ? 'publish' : isUpdate ? 'update' : 'create',
    );

    const safeHtml = sanitizeRichText(parsed.data.bodyHtml);
    const scheduledDate =
      parsed.data.scheduledAt && parsed.data.scheduledAt.length > 0
        ? new Date(parsed.data.scheduledAt)
        : null;
    const publishedAt =
      parsed.data.status === 'published'
        ? new Date()
        : parsed.data.status === 'scheduled' && scheduledDate
          ? scheduledDate
          : null;

    const postId = parsed.data.id ?? `post-${randomUUID()}`;
    const bodyJson = parsed.data.bodyJson ?? null;

    if (isUpdate && parsed.data.id) {
      await db
        .update(posts)
        .set({
          slug: parsed.data.slug,
          title: parsed.data.title,
          categoryId: parsed.data.categoryId,
          excerpt: parsed.data.excerpt,
          bodyHtml: safeHtml,
          bodyJson,
          coverKey: parsed.data.coverKey,
          status: parsed.data.status,
          isFeatured: parsed.data.isFeatured,
          scheduledAt: scheduledDate,
          publishedAt,
          seoTitle: parsed.data.seoTitle ?? null,
          seoDescription: parsed.data.seoDescription ?? null,
          canonicalUrl: parsed.data.canonicalUrl,
          updatedAt: new Date(),
        })
        .where(eq(posts.id, parsed.data.id));
    } else {
      await db.insert(posts).values({
        id: postId,
        slug: parsed.data.slug,
        title: parsed.data.title,
        categoryId: parsed.data.categoryId,
        authorId: actor.userId,
        excerpt: parsed.data.excerpt,
        bodyHtml: safeHtml,
        bodyJson,
        coverKey: parsed.data.coverKey,
        status: parsed.data.status,
        isFeatured: parsed.data.isFeatured,
        scheduledAt: scheduledDate,
        publishedAt,
        seoTitle: parsed.data.seoTitle ?? null,
        seoDescription: parsed.data.seoDescription ?? null,
        canonicalUrl: parsed.data.canonicalUrl,
      });
    }

    // Sync tags cleanly without N+1 selects.
    await db.delete(postTags).where(eq(postTags.postId, postId));
    const normalizedTags = parsed.data.tagNames
      .map((name) => ({ name: name.trim(), slug: slugifyTitle(name) }))
      .filter((t) => t.slug.length > 0);
    const uniqueSlugs = Array.from(new Set(normalizedTags.map((t) => t.slug)));

    if (uniqueSlugs.length > 0) {
      const existing = await getExistingTagsBySlugs(uniqueSlugs);
      const existingMap = new Map(existing.map((e) => [e.slug, e.id]));

      const missing = normalizedTags.filter(
        (t, idx, arr) =>
          !existingMap.has(t.slug) && arr.findIndex((x) => x.slug === t.slug) === idx,
      );

      for (const item of missing) {
        const tagId = `tag-${randomUUID()}`;
        await db
          .insert(tags)
          .values({ id: tagId, slug: item.slug, name: item.name })
          .onConflictDoNothing();
        existingMap.set(item.slug, tagId);
      }

      const tagRowsToInsert = uniqueSlugs
        .map((slug) => existingMap.get(slug))
        .filter((tagId): tagId is string => Boolean(tagId))
        .map((tagId) => ({
          id: `pt-${randomUUID()}`,
          postId,
          tagId,
        }));

      if (tagRowsToInsert.length > 0) {
        await db.insert(postTags).values(tagRowsToInsert).onConflictDoNothing();
      }
    }

    // Always append revision history snapshot.
    await db.insert(postRevisions).values({
      id: `rev-${randomUUID()}`,
      postId,
      editorId: actor.userId,
      title: parsed.data.title,
      bodyHtml: safeHtml,
      bodyJson,
      revisionNote: parsed.data.revisionNote || (isUpdate ? 'Suntingan' : 'Draf awal'),
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: isUpdate ? 'cms.post_updated' : 'cms.post_created',
      targetType: 'posts',
      targetId: postId,
      metadata: `slug=${parsed.data.slug}, status=${parsed.data.status}`,
    });

    revalidatePath('/admin/posts');
    revalidatePath('/wacana');
    revalidatePath(`/wacana/${parsed.data.slug}`);

    return {
      ok: true,
      id: postId,
      message: isUpdate ? 'Artikel & revisi berhasil diperbarui.' : 'Artikel baru berhasil disimpan.',
    };
  } catch (err: unknown) {
    return mapError(err);
  }
}

export async function deletePostAction(postId: string): Promise<CmsActionResult> {
  try {
    const actor = await requireMenuPermission('posts', 'delete');
    const [existing] = await db
      .select({ id: posts.id, slug: posts.slug, title: posts.title })
      .from(posts)
      .where(eq(posts.id, postId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Artikel tidak ditemukan.' };

    await db.delete(posts).where(eq(posts.id, existing.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.post_deleted',
      targetType: 'posts',
      targetId: existing.id,
      metadata: existing.title,
    });

    revalidatePath('/admin/posts');
    revalidatePath('/wacana');
    revalidatePath(`/wacana/${existing.slug}`);
    return { ok: true, message: `Artikel "${existing.title}" dihapus.` };
  } catch (err: unknown) {
    return mapError(err);
  }
}

export async function savePageAction(raw: unknown): Promise<CmsActionResult> {
  try {
    const parsed = pageSaveSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data laman tidak valid.' };
    }

    const isUpdate = Boolean(parsed.data.id);
    const wantsPublish = parsed.data.status === 'published';
    const actor = await requireMenuPermission(
      'pages',
      wantsPublish ? 'publish' : isUpdate ? 'update' : 'create',
    );

    const safeHtml = sanitizeRichText(parsed.data.bodyHtml);
    const pageId = parsed.data.id ?? `page-${randomUUID()}`;
    const bodyJson = parsed.data.bodyJson ?? null;
    const publishedAt = parsed.data.status === 'published' ? new Date() : null;

    if (isUpdate && parsed.data.id) {
      await db
        .update(pages)
        .set({
          slug: parsed.data.slug,
          title: parsed.data.title,
          bodyHtml: safeHtml,
          bodyJson,
          status: parsed.data.status,
          template: parsed.data.template,
          seoTitle: parsed.data.seoTitle ?? null,
          seoDescription: parsed.data.seoDescription ?? null,
          canonicalUrl: parsed.data.canonicalUrl,
          noIndex: parsed.data.noIndex,
          publishedAt,
          updatedAt: new Date(),
        })
        .where(eq(pages.id, parsed.data.id));
    } else {
      await db.insert(pages).values({
        id: pageId,
        slug: parsed.data.slug,
        title: parsed.data.title,
        bodyHtml: safeHtml,
        bodyJson,
        status: parsed.data.status,
        template: parsed.data.template,
        seoTitle: parsed.data.seoTitle ?? null,
        seoDescription: parsed.data.seoDescription ?? null,
        canonicalUrl: parsed.data.canonicalUrl,
        noIndex: parsed.data.noIndex,
        authorId: actor.userId,
        publishedAt,
      });
    }

    await writeAuditLog({
      actorId: actor.userId,
      action: isUpdate ? 'cms.page_updated' : 'cms.page_created',
      targetType: 'pages',
      targetId: pageId,
      metadata: `/${parsed.data.slug} (${parsed.data.status})`,
    });

    revalidatePath('/admin/pages');
    revalidatePath(`/${parsed.data.slug}`);
    return {
      ok: true,
      id: pageId,
      message: isUpdate ? 'Laman statis diperbarui.' : 'Laman statis berhasil dibuat.',
    };
  } catch (err: unknown) {
    return mapError(err);
  }
}

export async function deletePageAction(pageId: string): Promise<CmsActionResult> {
  try {
    const actor = await requireMenuPermission('pages', 'delete');
    const [existing] = await db
      .select({ id: pages.id, slug: pages.slug, title: pages.title })
      .from(pages)
      .where(eq(pages.id, pageId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Laman tidak ditemukan.' };

    await db.delete(pages).where(eq(pages.id, existing.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.page_deleted',
      targetType: 'pages',
      targetId: existing.id,
      metadata: `/${existing.slug}`,
    });

    revalidatePath('/admin/pages');
    revalidatePath(`/${existing.slug}`);
    return { ok: true, message: `Laman "${existing.title}" dihapus.` };
  } catch (err: unknown) {
    return mapError(err);
  }
}

export async function deleteMediaAssetAction(mediaId: string): Promise<CmsActionResult> {
  try {
    const actor = await requireMenuPermission('media', 'delete');
    const [existing] = await db
      .select({ id: mediaAssets.id, r2Key: mediaAssets.r2Key, fileName: mediaAssets.fileName })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, mediaId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Aset media tidak ditemukan.' };

    await deleteR2Object(existing.r2Key);
    await db.delete(mediaAssets).where(eq(mediaAssets.id, existing.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'media.deleted',
      targetType: 'media_assets',
      targetId: existing.id,
      metadata: existing.fileName,
    });

    revalidatePath('/admin/media');
    return { ok: true, message: `Media "${existing.fileName}" dihapus.` };
  } catch (err: unknown) {
    return mapError(err);
  }
}
