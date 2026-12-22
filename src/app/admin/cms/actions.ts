'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  mediaAssets,
  pages,
  postCategories,
  postRevisions,
  posts,
  postTags,
  tags,
} from '@/db/schema';
import { type CategoryOption } from '@/lib/dal/cms';
import { resolvePublishedAt } from '@/lib/editorial/publication';
import {
  hasMenuPermission,
  requireMenuPermission,
  writeAuditLog,
  type AuthenticatedAdminContext,
} from '@/lib/dal/rbac';
import { canMutatePost, ForbiddenError, UnauthorizedError, type PostStatus } from '@/lib/rbac';
import { sanitizeRichText } from '@/lib/sanitize';
import { deleteR2Object } from '@/lib/storage/r2';
import {
  pageSaveSchema,
  postSaveSchema,
  quickCategorySchema,
  slugifyTitle,
} from '@/lib/validators/cms';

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

/**
 * Anti-IDOR: a menu-level `update`/`delete` right is not enough to touch someone else's
 * post. Editing any post requires the publish right on the posts menu.
 */
async function assertCanMutatePost(
  actor: AuthenticatedAdminContext,
  post: { authorId: string; status: PostStatus },
): Promise<void> {
  const canEditAnyPost = await hasMenuPermission(actor, 'posts', 'publish');
  const allowed = canMutatePost({
    actorUserId: actor.userId,
    postAuthorId: post.authorId,
    postStatus: post.status,
    canEditAnyPost,
  });
  if (!allowed) {
    throw new ForbiddenError(
      'Anda hanya dapat mengubah artikel milik sendiri yang masih berstatus draf, review, atau revisi.',
    );
  }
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
    const postId = parsed.data.id ?? `post-${randomUUID()}`;
    const bodyJson = parsed.data.bodyJson ?? null;

    let previous: { status: PostStatus; publishedAt: Date | null; slug: string } | null = null;
    if (isUpdate && parsed.data.id) {
      const [existingPost] = await db
        .select({
          authorId: posts.authorId,
          status: posts.status,
          publishedAt: posts.publishedAt,
          slug: posts.slug,
        })
        .from(posts)
        .where(eq(posts.id, parsed.data.id))
        .limit(1);
      if (!existingPost) {
        return { ok: false, message: 'Artikel tidak ditemukan.' };
      }
      await assertCanMutatePost(actor, existingPost);
      previous = existingPost;
    }

    const publishedAt = resolvePublishedAt({
      nextStatus: parsed.data.status,
      scheduledDate,
      previous,
      now: new Date(),
    });

    const uniqueCategoryIds = Array.from(
      new Set([parsed.data.categoryId, ...(parsed.data.categoryIds ?? [])]),
    );
    const normalizedTags = parsed.data.tagNames
      .map((name) => ({ name: name.trim(), slug: slugifyTitle(name) }))
      .filter((t) => t.slug.length > 0);
    const uniqueSlugs = Array.from(new Set(normalizedTags.map((t) => t.slug)));

    // Post, categories, tags and revision are written atomically: a failure leaves the
    // previous version fully intact instead of a half-saved article.
    await db.transaction(async (tx) => {
      if (previous && parsed.data.id) {
        await tx
          .update(posts)
          .set({
            slug: parsed.data.slug,
            title: parsed.data.title,
            categoryId: parsed.data.categoryId,
            postFormat: parsed.data.postFormat,
            meta: parsed.data.meta ?? {},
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
        await tx.insert(posts).values({
          id: postId,
          slug: parsed.data.slug,
          title: parsed.data.title,
          categoryId: parsed.data.categoryId,
          postFormat: parsed.data.postFormat,
          meta: parsed.data.meta ?? {},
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

      // Sync multi-categories (post_categories junction table).
      await tx.delete(postCategories).where(eq(postCategories.postId, postId));
      if (uniqueCategoryIds.length > 0) {
        await tx
          .insert(postCategories)
          .values(
            uniqueCategoryIds.map((catId) => ({
              id: `pc-${randomUUID()}`,
              postId,
              categoryId: catId,
              isPrimary: catId === parsed.data.categoryId,
            })),
          )
          .onConflictDoNothing();
      }

      // Sync tags in batches (no per-tag round trips). Missing tags are inserted with
      // ON CONFLICT DO NOTHING and then re-read, so a tag created concurrently by another
      // request resolves to its real id instead of a never-inserted one.
      await tx.delete(postTags).where(eq(postTags.postId, postId));
      if (uniqueSlugs.length > 0) {
        const nameBySlug = new Map<string, string>();
        for (const tag of normalizedTags) {
          if (!nameBySlug.has(tag.slug)) nameBySlug.set(tag.slug, tag.name);
        }

        const existingTags = await tx
          .select({ id: tags.id, slug: tags.slug })
          .from(tags)
          .where(inArray(tags.slug, uniqueSlugs));
        const existingSlugs = new Set(existingTags.map((t) => t.slug));
        const missingSlugs = uniqueSlugs.filter((slug) => !existingSlugs.has(slug));

        let resolvedTags = existingTags;
        if (missingSlugs.length > 0) {
          await tx
            .insert(tags)
            .values(
              missingSlugs.map((slug) => ({
                id: `tag-${randomUUID()}`,
                slug,
                name: nameBySlug.get(slug) ?? slug,
              })),
            )
            .onConflictDoNothing();
          resolvedTags = await tx
            .select({ id: tags.id, slug: tags.slug })
            .from(tags)
            .where(inArray(tags.slug, uniqueSlugs));
        }

        const tagIdBySlug = new Map(resolvedTags.map((t) => [t.slug, t.id]));
        const tagRowsToInsert = uniqueSlugs
          .map((slug) => tagIdBySlug.get(slug))
          .filter((tagId): tagId is string => Boolean(tagId))
          .map((tagId) => ({ id: `pt-${randomUUID()}`, postId, tagId }));

        if (tagRowsToInsert.length > 0) {
          await tx.insert(postTags).values(tagRowsToInsert).onConflictDoNothing();
        }
      }

      // Always append revision history snapshot.
      await tx.insert(postRevisions).values({
        id: `rev-${randomUUID()}`,
        postId,
        editorId: actor.userId,
        title: parsed.data.title,
        bodyHtml: safeHtml,
        bodyJson,
        revisionNote: parsed.data.revisionNote || (isUpdate ? 'Suntingan' : 'Draf awal'),
      });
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
    if (previous && previous.slug !== parsed.data.slug) {
      revalidatePath(`/wacana/${previous.slug}`);
    }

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
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        authorId: posts.authorId,
        status: posts.status,
      })
      .from(posts)
      .where(eq(posts.id, postId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Artikel tidak ditemukan.' };
    await assertCanMutatePost(actor, existing);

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
          editorMode: parsed.data.editorMode,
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
        editorMode: parsed.data.editorMode,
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

export async function quickCreateCategoryAction(raw: unknown): Promise<{
  ok: boolean;
  message: string;
  category?: CategoryOption;
}> {
  try {
    const actor = await requireMenuPermission('posts', 'create');
    const parsed = quickCategorySchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Nama kategori tidak valid.',
      };
    }

    const baseSlug = slugifyTitle(parsed.data.name) || `kategori-${Date.now()}`;
    const [existing] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, baseSlug))
      .limit(1);

    const finalSlug = existing ? `${baseSlug}-${randomUUID().slice(0, 4)}` : baseSlug;
    const catId = `cat-${randomUUID().slice(0, 12)}`;

    await db.insert(categories).values({
      id: catId,
      slug: finalSlug,
      name: parsed.data.name,
      type: parsed.data.type,
      parentId: parsed.data.parentId || null,
      color: parsed.data.color,
      description: parsed.data.description || null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.category_quick_created',
      targetType: 'categories',
      targetId: catId,
      metadata: `name=${parsed.data.name}, slug=${finalSlug}`,
    });

    revalidatePath('/admin/posts');
    revalidatePath('/admin/categories');
    revalidatePath('/wacana');

    return {
      ok: true,
      message: `Kategori "${parsed.data.name}" ditambahkan.`,
      category: {
        id: catId,
        slug: finalSlug,
        name: parsed.data.name,
        type: parsed.data.type,
        parentId: parsed.data.parentId || null,
        color: parsed.data.color,
      },
    };
  } catch (err: unknown) {
    return mapError(err);
  }
}
