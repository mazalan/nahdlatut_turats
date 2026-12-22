'use server';

import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { revalidatePath } from 'next/cache';
import { and, eq, inArray } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '@/db';
import {
  archiveFolders,
  archiveItems,
  archiveSettings,
  archiveShares,
  digitizationPages,
  digitizationProjects,
  maktabahCategories,
  users,
} from '@/db/schema';
import { deleteArchiveObject, readArchiveObjectBuffer } from '@/lib/archive/storage';
import { buildArchiveSearchText, type ArchiveAccessActor } from '@/lib/archive/utils';
import {
  getArchiveFolderAuthorized,
  getArchiveItemAuthorized,
  getArchiveSettings,
} from '@/lib/dal/archive';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import {
  archiveFolderCreateSchema,
  archiveFolderUpdateSchema,
  archiveItemUpdateSchema,
  archiveMoveSchema,
  archiveSettingsUpdateSchema,
  archiveShareUpdateSchema,
  archiveToDigitizeSchema,
} from '@/lib/validators/archive';

export interface ArchiveActionResult {
  ok: boolean;
  message: string;
  id?: string;
  projectId?: string;
}

function toAccessActor(actor: {
  userId: string;
  roleId: string | null;
  roleLevel: number;
  role: string;
}): ArchiveAccessActor {
  return {
    userId: actor.userId,
    roleId: actor.roleId,
    roleLevel: actor.roleLevel,
    isSuperAdmin: actor.roleLevel >= 100 || actor.role === 'super_admin',
  };
}

export async function createArchiveFolderAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'create');
    const parsed = archiveFolderCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data folder tidak valid.' };
    }

    const d = parsed.data;
    const settings = await getArchiveSettings();
    const accessActor = toAccessActor(actor);

    if (d.parentId) {
      const parent = await getArchiveFolderAuthorized(accessActor, d.parentId, 'view');
      if (!parent) {
        return { ok: false, message: 'Folder induk tidak ditemukan atau tidak diizinkan.' };
      }
    }

    let visibility = d.visibility;
    if (visibility === 'team' && actor.roleLevel < settings.teamMinRoleLevel) {
      visibility = 'private';
    }

    const id = `afld-${randomUUID()}`;
    await db.insert(archiveFolders).values({
      id,
      parentId: d.parentId ?? null,
      name: d.name,
      description: d.description,
      ownerId: actor.userId,
      visibility,
      minRoleLevel: visibility === 'role_level' ? (d.minRoleLevel ?? settings.teamMinRoleLevel) : null,
      provinceId: d.provinceId ?? null,
      regencyId: d.regencyId ?? null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.folder_created',
      targetType: 'archive_folders',
      targetId: id,
      metadata: `name=${d.name}, vis=${visibility}`,
    });

    revalidatePath('/admin/arsip');
    return { ok: true, id, message: `Folder "${d.name}" berhasil dibuat.` };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal membuat folder.' };
  }
}

export async function updateArchiveFolderAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'update');
    const parsed = archiveFolderUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data folder tidak valid.' };
    }

    const auth = await getArchiveFolderAuthorized(toAccessActor(actor), parsed.data.id, 'edit');
    if (!auth) {
      return { ok: false, message: 'Folder tidak ditemukan atau Anda tidak berhak menyuntingnya.' };
    }

    await db
      .update(archiveFolders)
      .set({
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.parentId !== undefined && parsed.data.parentId !== parsed.data.id
          ? { parentId: parsed.data.parentId }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(archiveFolders.id, parsed.data.id));

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Folder berhasil diperbarui.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memperbarui folder.' };
  }
}

export async function updateArchiveItemMetadataAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'update');
    const parsed = archiveItemUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Metadata arsip tidak valid.' };
    }

    const d = parsed.data;
    const accessActor = toAccessActor(actor);
    const auth = await getArchiveItemAuthorized(accessActor, d.id, 'edit');
    if (!auth) {
      return { ok: false, message: 'Berkas tidak ditemukan atau Anda tidak memiliki izin sunting.' };
    }

    let folderName: string | null = null;
    const targetFolderId = d.folderId !== undefined ? d.folderId : auth.item.folderId;
    if (targetFolderId) {
      const fAuth = await getArchiveFolderAuthorized(accessActor, targetFolderId, 'view');
      if (!fAuth) return { ok: false, message: 'Folder tujuan tidak diizinkan.' };
      folderName = fAuth.folder.name;
    }

    const [ownerRow] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, auth.item.ownerId))
      .limit(1);

    // Only kurator/admin (canVerify) may mark status verified/archived
    let nextStatus = d.curationStatus;
    if (
      (nextStatus === 'verified' || nextStatus === 'archived') &&
      actor.roleLevel < auth.settings.teamMinRoleLevel
    ) {
      nextStatus = auth.item.curationStatus;
    }

    const searchNormalized = buildArchiveSearchText({
      title: d.title,
      description: d.description,
      originalFileName: auth.item.originalFileName,
      collectorName: d.collectorName ?? null,
      estimatedPeriod: d.estimatedPeriod ?? null,
      tags: d.tags,
      folderName,
      ownerName: ownerRow?.name ?? '',
    });

    await db
      .update(archiveItems)
      .set({
        title: d.title,
        description: d.description,
        folderId: targetFolderId ?? null,
        objectType: d.objectType,
        scriptType: d.scriptType,
        curationStatus: nextStatus,
        collectorName: d.collectorName?.trim() || null,
        estimatedPeriod: d.estimatedPeriod?.trim() || null,
        foundDate: d.foundDate?.trim() || null,
        provinceId: d.provinceId?.trim() || null,
        regencyId: d.regencyId?.trim() || null,
        tags: d.tags,
        searchNormalized,
        updatedAt: new Date(),
      })
      .where(eq(archiveItems.id, d.id));

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Keterangan & metadata arsip tersimpan.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal menyimpan metadata.' };
  }
}

export async function moveArchiveItemsAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'update');
    const parsed = archiveMoveSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: 'Permintaan pemindahan tidak valid.' };
    }

    const accessActor = toAccessActor(actor);
    if (parsed.data.targetFolderId) {
      const fAuth = await getArchiveFolderAuthorized(accessActor, parsed.data.targetFolderId, 'view');
      if (!fAuth) return { ok: false, message: 'Folder tujuan tidak diizinkan.' };
    }

    const allowedIds: string[] = [];
    for (const id of parsed.data.itemIds) {
      const auth = await getArchiveItemAuthorized(accessActor, id, 'edit');
      if (auth) allowedIds.push(id);
    }

    if (allowedIds.length === 0) {
      return { ok: false, message: 'Tidak ada berkas yang berhak dipindahkan.' };
    }

    await db
      .update(archiveItems)
      .set({ folderId: parsed.data.targetFolderId, updatedAt: new Date() })
      .where(inArray(archiveItems.id, allowedIds));

    revalidatePath('/admin/arsip');
    return { ok: true, message: `${allowedIds.length} berkas berhasil dipindahkan.` };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memindahkan berkas.' };
  }
}

export async function updateArchiveSharingAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'update');
    const parsed = archiveShareUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Pengaturan berbagi tidak valid.' };
    }

    const d = parsed.data;
    const accessActor = toAccessActor(actor);
    const settings = await getArchiveSettings();

    if (d.targetType === 'item') {
      const auth = await getArchiveItemAuthorized(accessActor, d.targetId, 'share');
      if (!auth) return { ok: false, message: 'Anda tidak berhak mengatur izin berbagi berkas ini.' };
      await db
        .update(archiveItems)
        .set({
          visibility: d.visibility,
          minRoleLevel:
            d.visibility === 'role_level' ? (d.minRoleLevel ?? settings.teamMinRoleLevel) : null,
          updatedAt: new Date(),
        })
        .where(eq(archiveItems.id, d.targetId));
    } else {
      const auth = await getArchiveFolderAuthorized(accessActor, d.targetId, 'share');
      if (!auth) return { ok: false, message: 'Anda tidak berhak mengatur izin berbagi folder ini.' };
      await db
        .update(archiveFolders)
        .set({
          visibility: d.visibility,
          minRoleLevel:
            d.visibility === 'role_level' ? (d.minRoleLevel ?? settings.teamMinRoleLevel) : null,
          updatedAt: new Date(),
        })
        .where(eq(archiveFolders.id, d.targetId));
    }

    // Replace explicit granular grants cleanly
    await db
      .delete(archiveShares)
      .where(
        and(eq(archiveShares.targetType, d.targetType), eq(archiveShares.targetId, d.targetId)),
      );

    if (d.grants.length > 0) {
      await db
        .insert(archiveShares)
        .values(
          d.grants.map((g) => ({
            id: `ashr-${randomUUID()}`,
            targetType: d.targetType,
            targetId: d.targetId,
            subjectType: g.subjectType,
            subjectId: g.subjectId,
            permission: g.permission,
            grantedBy: actor.userId,
          })),
        )
        .onConflictDoNothing();
    }

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.sharing_updated',
      targetType: d.targetType === 'item' ? 'archive_items' : 'archive_folders',
      targetId: d.targetId,
      metadata: `visibility=${d.visibility}, minRole=${d.minRoleLevel ?? '-'}, grants=${d.grants.length}`,
    });

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Pengaturan privasi & berbagi berhasil diperbarui.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memperbarui berbagi.' };
  }
}

export async function softDeleteArchiveItemAction(itemId: string): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'delete');
    const auth = await getArchiveItemAuthorized(toAccessActor(actor), itemId, 'delete');
    if (!auth) return { ok: false, message: 'Anda tidak berhak menghapus berkas ini.' };

    await db
      .update(archiveItems)
      .set({ deletedAt: new Date(), deletedBy: actor.userId, updatedAt: new Date() })
      .where(eq(archiveItems.id, itemId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.item_trashed',
      targetType: 'archive_items',
      targetId: itemId,
      metadata: auth.item.originalFileName,
    });

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Berkas dipindahkan ke Tong Sampah.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memindahkan ke sampah.' };
  }
}

export async function restoreArchiveItemAction(itemId: string): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'delete');
    const auth = await getArchiveItemAuthorized(toAccessActor(actor), itemId, 'delete');
    if (!auth) return { ok: false, message: 'Anda tidak berhak memulihkan berkas ini.' };

    await db
      .update(archiveItems)
      .set({ deletedAt: null, deletedBy: null, updatedAt: new Date() })
      .where(eq(archiveItems.id, itemId));

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Berkas berhasil dipulihkan dari Tong Sampah.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memulihkan berkas.' };
  }
}

export async function permanentDeleteArchiveItemAction(itemId: string): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'delete');
    if (actor.roleLevel < 80 && actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Penghapusan permanen hanya boleh dilakukan oleh Admin / Super Admin.',
      };
    }

    const auth = await getArchiveItemAuthorized(toAccessActor(actor), itemId, 'delete');
    if (!auth) return { ok: false, message: 'Berkas tidak ditemukan atau tidak diizinkan.' };

    await Promise.allSettled([
      deleteArchiveObject(auth.item.masterKey, auth.item.storageDriver),
      deleteArchiveObject(auth.item.previewKey, auth.item.storageDriver),
      deleteArchiveObject(auth.item.thumbKey, auth.item.storageDriver),
    ]);

    await db
      .delete(archiveShares)
      .where(and(eq(archiveShares.targetType, 'item'), eq(archiveShares.targetId, itemId)));
    await db.delete(archiveItems).where(eq(archiveItems.id, itemId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.item_deleted_permanent',
      targetType: 'archive_items',
      targetId: itemId,
      metadata: `file=${auth.item.originalFileName}, sha256=${auth.item.masterSha256.slice(0, 12)}`,
    });

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Berkas arsip dihapus permanen dari penyimpanan & database.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal menghapus permanen.' };
  }
}

export async function softDeleteArchiveFolderAction(folderId: string): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'delete');
    const auth = await getArchiveFolderAuthorized(toAccessActor(actor), folderId, 'delete');
    if (!auth) return { ok: false, message: 'Anda tidak berhak menghapus folder ini.' };

    await db
      .update(archiveFolders)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(archiveFolders.id, folderId));

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Folder dipindahkan ke Tong Sampah.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal menghapus folder.' };
  }
}

export async function restoreArchiveFolderAction(folderId: string): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'delete');
    const auth = await getArchiveFolderAuthorized(toAccessActor(actor), folderId, 'delete');
    if (!auth) return { ok: false, message: 'Anda tidak berhak memulihkan folder ini.' };

    await db
      .update(archiveFolders)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(archiveFolders.id, folderId));

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Folder dipulihkan.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal memulihkan folder.' };
  }
}

export async function updateArchiveSettingsAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('arsip', 'update');
    if (actor.roleLevel < 80 && actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Admin / Super Admin yang dapat mengubah pengaturan Brankas Arsip.',
      };
    }

    const parsed = archiveSettingsUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Pengaturan tidak valid.' };
    }

    const d = parsed.data;
    await db
      .insert(archiveSettings)
      .values({
        id: 'default',
        maxFileSizeMb: d.maxFileSizeMb,
        previewWebpQuality: d.previewWebpQuality,
        previewMaxPx: d.previewMaxPx,
        teamMinRoleLevel: d.teamMinRoleLevel,
        trashRetentionDays: d.trashRetentionDays,
        allowContributorUpload: d.allowContributorUpload,
        updatedBy: actor.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: archiveSettings.id,
        set: {
          maxFileSizeMb: d.maxFileSizeMb,
          previewWebpQuality: d.previewWebpQuality,
          previewMaxPx: d.previewMaxPx,
          teamMinRoleLevel: d.teamMinRoleLevel,
          trashRetentionDays: d.trashRetentionDays,
          allowContributorUpload: d.allowContributorUpload,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.settings_updated',
      targetType: 'archive_settings',
      targetId: 'default',
      metadata: `maxMb=${d.maxFileSizeMb}, previewQ=${d.previewWebpQuality}, teamMinLv=${d.teamMinRoleLevel}`,
    });

    revalidatePath('/admin/arsip');
    return { ok: true, message: 'Pengaturan Brankas Arsip berhasil disimpan.' };
  } catch (err: unknown) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.' };
  }
}

export async function sendArchiveItemsToDigitizeAction(raw: unknown): Promise<ArchiveActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'create');
    const parsed = archiveToDigitizeSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Permintaan tidak valid.' };
    }

    const d = parsed.data;
    const accessActor = toAccessActor(actor);

    const eligibleItems: (typeof archiveItems.$inferSelect)[] = [];
    for (const id of d.itemIds) {
      const auth = await getArchiveItemAuthorized(accessActor, id, 'view');
      if (auth && auth.item.kind === 'image' && !auth.item.deletedAt) {
        eligibleItems.push(auth.item);
      }
    }

    if (eligibleItems.length === 0) {
      return { ok: false, message: 'Pilih minimal 1 foto arsip (non-PDF) yang Anda miliki aksesnya.' };
    }

    const catSeed =
      MAKTABAH_CATEGORIES.find((c) => c.id === d.categoryId) ?? MAKTABAH_CATEGORIES[0]!;
    await db
      .insert(maktabahCategories)
      .values({
        id: catSeed.id,
        shamelaCategoryId: catSeed.shamelaCategoryId,
        nameAr: catSeed.nameAr,
        nameId: catSeed.nameId,
        slug: catSeed.slug,
        coverTheme: catSeed.coverTheme,
        sortOrder: catSeed.sortOrder,
      })
      .onConflictDoNothing();

    const projectId = `dproj-${randomUUID()}`;
    await db.insert(digitizationProjects).values({
      id: projectId,
      titleAr: d.titleAr?.trim() || d.titleLatin,
      titleLatin: d.titleLatin,
      authorNameAr: d.authorNameAr?.trim() || 'مؤلف غير محدد',
      authorNameLatin: d.authorNameLatin?.trim() || 'Ulama Nusantara',
      categoryId: catSeed.id,
      scriptType: d.scriptType,
      status: 'draft',
      createdBy: actor.userId,
    });

    const now = new Date();
    const year = String(now.getUTCFullYear());
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');

    for (let i = 0; i < eligibleItems.length; i += 1) {
      const item = eligibleItems[i]!;
      const sourceBuf = await readArchiveObjectBuffer(
        item.previewKey ?? item.masterKey,
        item.storageDriver,
      );
      const webpBuf = await sharp(sourceBuf, { limitInputPixels: 120_000_000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88, effort: 4 })
        .toBuffer();

      const localKey = `local/digitize/${year}/${month}/${randomUUID()}.webp`;
      const absPath = resolveSafeLocalUploadPath(localKey.split('/'));
      if (!absPath) continue;
      await mkdir(path.dirname(absPath), { recursive: true });
      await writeFile(absPath, webpBuf);

      await db.insert(digitizationPages).values({
        id: `dpage-${randomUUID()}`,
        projectId,
        pageNumber: i + 1,
        imageR2Key: localKey,
        imageUrl: `/api/media/file/${localKey}`,
        status: 'queued',
      });
    }

    await recalculateProjectCounters(projectId);
    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.sent_to_digitize',
      targetType: 'digitization_projects',
      targetId: projectId,
      metadata: `fromArchiveItems=${eligibleItems.length}`,
    });

    revalidatePath('/admin/digitize');
    return {
      ok: true,
      projectId,
      message: `${eligibleItems.length} foto berhasil dikirim ke Studio Digitalisasi!`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mengirim foto ke Studio Digitalisasi.',
    };
  }
}
