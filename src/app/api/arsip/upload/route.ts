import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { archiveFolders, archiveItems } from '@/db/schema';
import { storeArchiveFileThreeTier } from '@/lib/archive/storage';
import {
  buildArchiveSearchText,
  sanitizeArchiveFileName,
  titleFromFileName,
} from '@/lib/archive/utils';
import { getArchiveFolderAuthorized, getArchiveSettings } from '@/lib/dal/archive';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  archiveObjectTypeSchema,
  archiveScriptTypeSchema,
  archiveVisibilitySchema,
} from '@/lib/validators/archive';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('arsip', 'create');
    const settings = await getArchiveSettings();

    if (!settings.allowContributorUpload && actor.roleLevel < settings.teamMinRoleLevel) {
      return NextResponse.json(
        { ok: false, error: 'Unggah temuan oleh kontributor umum sedang dinonaktifkan admin.' },
        { status: 403 },
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'Berkas tidak ditemukan pada permintaan upload.' },
        { status: 400 },
      );
    }

    const rawFolderId = String(formData.get('folderId') ?? '').trim();
    const folderId = rawFolderId.length > 0 ? rawFolderId : null;
    let folderName: string | null = null;

    if (folderId) {
      const authorizedFolder = await getArchiveFolderAuthorized(
        {
          userId: actor.userId,
          roleId: actor.roleId,
          roleLevel: actor.roleLevel,
          isSuperAdmin: actor.roleLevel >= 100 || actor.role === 'super_admin',
        },
        folderId,
        'view',
      );
      if (!authorizedFolder) {
        return NextResponse.json(
          { ok: false, error: 'Folder tujuan tidak ditemukan atau tidak Anda miliki.' },
          { status: 403 },
        );
      }
      folderName = authorizedFolder.folder.name;
    }

    const rawTitle = String(formData.get('title') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim().slice(0, 4000);
    const collectorName = String(formData.get('collectorName') ?? '').trim().slice(0, 160) || null;
    const estimatedPeriod = String(formData.get('estimatedPeriod') ?? '').trim().slice(0, 100) || null;
    const foundDate = String(formData.get('foundDate') ?? '').trim().slice(0, 40) || null;
    const provinceId = String(formData.get('provinceId') ?? '').trim().slice(0, 40) || null;
    const regencyId = String(formData.get('regencyId') ?? '').trim().slice(0, 40) || null;

    const tags = String(formData.get('tags') ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0 && t.length <= 40)
      .slice(0, 30);

    const objectTypeParsed = archiveObjectTypeSchema.safeParse(
      String(formData.get('objectType') ?? 'manuscript'),
    );
    const objectType = objectTypeParsed.success ? objectTypeParsed.data : 'manuscript';

    const scriptTypeParsed = archiveScriptTypeSchema.safeParse(
      String(formData.get('scriptType') ?? 'arab'),
    );
    const scriptType = scriptTypeParsed.success ? scriptTypeParsed.data : 'arab';

    // Private by default! Only team members (or super admin) may default directly to 'team'
    const visibilityParsed = archiveVisibilitySchema.safeParse(
      String(formData.get('visibility') ?? 'private'),
    );
    let visibility = visibilityParsed.success ? visibilityParsed.data : 'private';
    if (visibility === 'team' && actor.roleLevel < settings.teamMinRoleLevel) {
      visibility = 'private';
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const stored = await storeArchiveFileThreeTier({
      buffer,
      maxFileSizeMb: settings.maxFileSizeMb,
      previewWebpQuality: settings.previewWebpQuality,
      previewMaxPx: settings.previewMaxPx,
    });

    const safeFileName = sanitizeArchiveFileName(fileEntry.name || `temuan.${stored.detected.ext}`);
    const finalTitle = (rawTitle || titleFromFileName(safeFileName)).slice(0, 160);
    const searchNormalized = buildArchiveSearchText({
      title: finalTitle,
      description,
      originalFileName: safeFileName,
      collectorName,
      estimatedPeriod,
      tags,
      folderName,
      ownerName: actor.name,
    });

    const itemId = `arc-${randomUUID()}`;
    await db.insert(archiveItems).values({
      id: itemId,
      folderId,
      ownerId: actor.userId,
      title: finalTitle,
      description,
      originalFileName: safeFileName,
      mimeType: stored.detected.mimeType,
      kind: stored.detected.kind,
      masterKey: stored.masterKey,
      masterSizeBytes: stored.masterSizeBytes,
      masterSha256: stored.masterSha256,
      previewKey: stored.previewKey,
      previewSizeBytes: stored.previewSizeBytes,
      thumbKey: stored.thumbKey,
      thumbSizeBytes: stored.thumbSizeBytes,
      storageDriver: stored.storageDriver,
      width: stored.width,
      height: stored.height,
      blurDataUrl: stored.blurDataUrl,
      exifJson: stored.exif,
      objectType,
      scriptType,
      curationStatus: 'draft',
      collectorName,
      estimatedPeriod,
      foundDate,
      provinceId,
      regencyId,
      tags,
      searchNormalized,
      visibility,
    });

    // Touch parent folder updatedAt cleanly
    if (folderId) {
      await db
        .update(archiveFolders)
        .set({ updatedAt: new Date() })
        .where(eq(archiveFolders.id, folderId));
    }

    await writeAuditLog({
      actorId: actor.userId,
      action: 'archive.item_uploaded',
      targetType: 'archive_items',
      targetId: itemId,
      metadata: `${safeFileName} (${stored.masterSizeBytes}B, sha256=${stored.masterSha256.slice(0, 12)}, vis=${visibility}, driver=${stored.storageDriver})`,
    });

    return NextResponse.json(
      {
        ok: true,
        id: itemId,
        title: finalTitle,
        masterSizeBytes: stored.masterSizeBytes,
        previewSizeBytes: stored.previewSizeBytes,
        sha256: stored.masterSha256,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ ok: false, error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Gagal mengunggah berkas arsip.' },
      { status: 400 },
    );
  }
}
