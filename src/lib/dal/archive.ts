import 'server-only';
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import {
  archiveFolders,
  archiveItems,
  archiveSettings,
  archiveShares,
  roles,
  users,
  type ArchiveCurationStatus,
  type ArchiveExifMetadata,
  type ArchiveItemKind,
  type ArchiveObjectType,
  type ArchiveScriptType,
  type ArchiveSharePermission,
  type ArchiveShareSubjectType,
  type ArchiveVisibility,
} from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { canAccessArchiveResource, type ArchiveAccessActor } from '@/lib/archive/utils';
import { containsPattern } from '@/lib/sql-like';

export interface ArchiveSettingsDTO {
  maxFileSizeMb: number;
  previewWebpQuality: number;
  previewMaxPx: number;
  teamMinRoleLevel: number;
  trashRetentionDays: number;
  allowContributorUpload: boolean;
}

export interface ArchiveShareDTO {
  id: string;
  subjectType: ArchiveShareSubjectType;
  subjectId: string;
  subjectLabel: string;
  permission: ArchiveSharePermission;
}

export interface ArchiveFolderDTO {
  id: string;
  parentId: string | null;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  visibility: ArchiveVisibility;
  minRoleLevel: number | null;
  provinceId: string | null;
  regencyId: string | null;
  isOwn: boolean;
  shares: ArchiveShareDTO[];
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
  deletedAt: string | null;
  createdAt: string;
}

export interface ArchiveItemDTO {
  id: string;
  folderId: string | null;
  folderName: string | null;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  originalFileName: string;
  mimeType: string;
  kind: ArchiveItemKind;
  masterSizeBytes: number;
  masterSha256: string;
  previewSizeBytes: number | null;
  thumbSizeBytes: number | null;
  hasPreview: boolean;
  hasThumb: boolean;
  storageDriver: 'local' | 'r2';
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
  exifJson: ArchiveExifMetadata;
  objectType: ArchiveObjectType;
  scriptType: ArchiveScriptType;
  curationStatus: ArchiveCurationStatus;
  collectorName: string | null;
  estimatedPeriod: string | null;
  foundDate: string | null;
  provinceId: string | null;
  regencyId: string | null;
  tags: string[];
  visibility: ArchiveVisibility;
  minRoleLevel: number | null;
  shares: ArchiveShareDTO[];
  isOwn: boolean;
  canDownloadMaster: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
  thumbUrl: string;
  viewUrl: string;
  masterUrl: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArchiveShareOptionUser {
  id: string;
  name: string;
  email: string;
  roleName: string;
}

export interface ArchiveShareOptionRole {
  id: string;
  slug: string;
  name: string;
  level: number;
}

export interface ArchiveWorkspacePayload {
  isDatabaseReady: boolean;
  settings: ArchiveSettingsDTO;
  scope: 'all' | 'mine' | 'team' | 'shared' | 'trash';
  currentFolderId: string | null;
  breadcrumbs: { id: string; name: string }[];
  folders: ArchiveFolderDTO[];
  items: ArchiveItemDTO[];
  stats: {
    accessibleCount: number;
    myPrivateCount: number;
    teamSharedCount: number;
    trashCount: number;
    totalMasterBytes: number;
    totalPreviewBytes: number;
  };
  shareUsers: ArchiveShareOptionUser[];
  shareRoles: ArchiveShareOptionRole[];
}

export const DEFAULT_ARCHIVE_SETTINGS: ArchiveSettingsDTO = {
  maxFileSizeMb: 50,
  previewWebpQuality: 92,
  previewMaxPx: 3200,
  teamMinRoleLevel: 50,
  trashRetentionDays: 30,
  allowContributorUpload: true,
};

export async function getArchiveSettings(): Promise<ArchiveSettingsDTO> {
  try {
    const [row] = await db
      .select({
        maxFileSizeMb: archiveSettings.maxFileSizeMb,
        previewWebpQuality: archiveSettings.previewWebpQuality,
        previewMaxPx: archiveSettings.previewMaxPx,
        teamMinRoleLevel: archiveSettings.teamMinRoleLevel,
        trashRetentionDays: archiveSettings.trashRetentionDays,
        allowContributorUpload: archiveSettings.allowContributorUpload,
      })
      .from(archiveSettings)
      .where(eq(archiveSettings.id, 'default'))
      .limit(1);

    return row ?? DEFAULT_ARCHIVE_SETTINGS;
  } catch {
    return DEFAULT_ARCHIVE_SETTINGS;
  }
}

export async function listSharesByTargets(
  targetType: 'item' | 'folder',
  targetIds: string[],
): Promise<Map<string, ArchiveShareDTO[]>> {
  const result = new Map<string, ArchiveShareDTO[]>();
  if (targetIds.length === 0) return result;

  const rows = await db
    .select({
      id: archiveShares.id,
      targetId: archiveShares.targetId,
      subjectType: archiveShares.subjectType,
      subjectId: archiveShares.subjectId,
      permission: archiveShares.permission,
    })
    .from(archiveShares)
    .where(and(eq(archiveShares.targetType, targetType), inArray(archiveShares.targetId, targetIds)));

  const userIds = Array.from(
    new Set(rows.filter((r) => r.subjectType === 'user').map((r) => r.subjectId)),
  );
  const roleIds = Array.from(
    new Set(rows.filter((r) => r.subjectType === 'role').map((r) => r.subjectId)),
  );

  const [userRows, roleRows] = await Promise.all([
    userIds.length > 0
      ? db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(inArray(users.id, userIds))
      : Promise.resolve([]),
    roleIds.length > 0
      ? db
          .select({ id: roles.id, name: roles.name, level: roles.level })
          .from(roles)
          .where(inArray(roles.id, roleIds))
      : Promise.resolve([]),
  ]);

  const userLabel = new Map(userRows.map((u) => [u.id, `${u.name} (${u.email})`]));
  const roleLabel = new Map(roleRows.map((r) => [r.id, `${r.name} (Lv. ${r.level})`]));

  for (const r of rows) {
    const label =
      r.subjectType === 'user'
        ? (userLabel.get(r.subjectId) ?? 'Pengguna')
        : (roleLabel.get(r.subjectId) ?? 'Role');
    const list = result.get(r.targetId) ?? [];
    list.push({
      id: r.id,
      subjectType: r.subjectType,
      subjectId: r.subjectId,
      subjectLabel: label,
      permission: r.permission,
    });
    result.set(r.targetId, list);
  }

  return result;
}

export async function getArchiveItemAuthorized(
  actor: ArchiveAccessActor,
  itemId: string,
  action: 'view' | 'download' | 'edit' | 'delete' | 'share',
): Promise<{
  item: typeof archiveItems.$inferSelect;
  settings: ArchiveSettingsDTO;
  shares: ArchiveShareDTO[];
} | null> {
  const [settings, rows] = await Promise.all([
    getArchiveSettings(),
    db.select().from(archiveItems).where(eq(archiveItems.id, itemId)).limit(1),
  ]);

  const item = rows[0];
  if (!item) return null;

  const sharesMap = await listSharesByTargets('item', [item.id]);
  const shares = sharesMap.get(item.id) ?? [];

  // Also check inherited folder share grants if item belongs to a folder
  let folderShares: ArchiveShareDTO[] = [];
  if (item.folderId) {
    const fMap = await listSharesByTargets('folder', [item.folderId]);
    folderShares = fMap.get(item.folderId) ?? [];
  }

  const allowed = canAccessArchiveResource(
    actor,
    {
      ownerId: item.ownerId,
      visibility: item.visibility,
      minRoleLevel: item.minRoleLevel,
      shares: [...shares, ...folderShares],
    },
    settings.teamMinRoleLevel,
    action,
  );

  if (!allowed) return null;
  return { item, settings, shares };
}

export async function getArchiveFolderAuthorized(
  actor: ArchiveAccessActor,
  folderId: string,
  action: 'view' | 'download' | 'edit' | 'delete' | 'share',
): Promise<{ folder: typeof archiveFolders.$inferSelect; settings: ArchiveSettingsDTO } | null> {
  const [settings, rows] = await Promise.all([
    getArchiveSettings(),
    db.select().from(archiveFolders).where(eq(archiveFolders.id, folderId)).limit(1),
  ]);

  const folder = rows[0];
  if (!folder) return null;

  const sharesMap = await listSharesByTargets('folder', [folder.id]);
  const shares = sharesMap.get(folder.id) ?? [];

  const allowed = canAccessArchiveResource(
    actor,
    {
      ownerId: folder.ownerId,
      visibility: folder.visibility,
      minRoleLevel: folder.minRoleLevel,
      shares,
    },
    settings.teamMinRoleLevel,
    action,
  );

  if (!allowed) return null;
  return { folder, settings };
}

export async function listArchiveWorkspace(
  actor: ArchiveAccessActor,
  params: {
    scope?: 'all' | 'mine' | 'team' | 'shared' | 'trash';
    folderId?: string | null;
    q?: string;
    objectType?: string;
    scriptType?: string;
    curationStatus?: string;
    kind?: string;
  },
): Promise<ArchiveWorkspacePayload> {
  const scope = params.scope ?? 'all';
  const currentFolderId = scope === 'all' || scope === 'mine' ? (params.folderId ?? null) : null;
  const searchRaw = params.q?.trim() ?? '';
  const searchNorm = searchRaw ? normalizeArabicSearch(searchRaw) : '';

  try {
    const settings = await getArchiveSettings();

    const [allFolders, allRoles, allUsers] = await Promise.all([
      db
        .select({
          id: archiveFolders.id,
          parentId: archiveFolders.parentId,
          name: archiveFolders.name,
          description: archiveFolders.description,
          ownerId: archiveFolders.ownerId,
          ownerName: users.name,
          visibility: archiveFolders.visibility,
          minRoleLevel: archiveFolders.minRoleLevel,
          provinceId: archiveFolders.provinceId,
          regencyId: archiveFolders.regencyId,
          deletedAt: archiveFolders.deletedAt,
          createdAt: archiveFolders.createdAt,
        })
        .from(archiveFolders)
        .innerJoin(users, eq(archiveFolders.ownerId, users.id))
        .orderBy(asc(archiveFolders.name))
        .limit(500),
      db
        .select({ id: roles.id, slug: roles.slug, name: roles.name, level: roles.level })
        .from(roles)
        .orderBy(desc(roles.level)),
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          roleName: roles.name,
        })
        .from(users)
        .leftJoin(roles, eq(users.roleId, roles.id))
        .where(eq(users.isActive, true))
        .orderBy(asc(users.name))
        .limit(200),
    ]);

    const folderMap = new Map(allFolders.map((f) => [f.id, f]));
    const folderSharesMap = await listSharesByTargets(
      'folder',
      allFolders.map((f) => f.id),
    );

    const accessibleFolders = allFolders.filter((f) => {
      if (scope === 'trash') {
        return f.deletedAt !== null && (actor.isSuperAdmin || f.ownerId === actor.userId);
      }
      if (f.deletedAt !== null) return false;
      const shares = folderSharesMap.get(f.id) ?? [];
      return canAccessArchiveResource(
        actor,
        {
          ownerId: f.ownerId,
          visibility: f.visibility,
          minRoleLevel: f.minRoleLevel,
          shares,
        },
        settings.teamMinRoleLevel,
        'view',
      );
    });

    // Build breadcrumbs for currentFolderId
    const breadcrumbs: { id: string; name: string }[] = [];
    if (currentFolderId) {
      let cursor: string | null = currentFolderId;
      const guard = new Set<string>();
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor);
        const f = folderMap.get(cursor);
        if (!f) break;
        breadcrumbs.unshift({ id: f.id, name: f.name });
        cursor = f.parentId;
      }
    }

    const visibleSubfolders = searchRaw
      ? []
      : accessibleFolders
          .filter((f) => {
            if (scope === 'trash') return true;
            if (scope === 'mine') {
              return f.ownerId === actor.userId && f.parentId === currentFolderId;
            }
            if (scope === 'team') {
              return f.visibility === 'team';
            }
            if (scope === 'shared') {
              const hasGrant = (folderSharesMap.get(f.id) ?? []).some(
                (s) =>
                  (s.subjectType === 'user' && s.subjectId === actor.userId) ||
                  (s.subjectType === 'role' && actor.roleId !== null && s.subjectId === actor.roleId),
              );
              return f.ownerId !== actor.userId && (hasGrant || f.visibility === 'role_level');
            }
            return f.parentId === currentFolderId;
          })
          .map((f): ArchiveFolderDTO => {
            const shares = folderSharesMap.get(f.id) ?? [];
            const resource = {
              ownerId: f.ownerId,
              visibility: f.visibility,
              minRoleLevel: f.minRoleLevel,
              shares,
            };
            return {
              id: f.id,
              parentId: f.parentId,
              name: f.name,
              description: f.description,
              ownerId: f.ownerId,
              ownerName: f.ownerName,
              visibility: f.visibility,
              minRoleLevel: f.minRoleLevel,
              provinceId: f.provinceId,
              regencyId: f.regencyId,
              isOwn: f.ownerId === actor.userId,
              shares,
              canEdit: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'edit'),
              canDelete: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'delete'),
              canShare: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'share'),
              deletedAt: f.deletedAt ? f.deletedAt.toISOString() : null,
              createdAt: f.createdAt.toISOString(),
            };
          });

    // Query candidate items efficiently
    const whereClauses = [
      scope === 'trash' ? isNotNull(archiveItems.deletedAt) : isNull(archiveItems.deletedAt),
    ];

    if (searchRaw) {
      whereClauses.push(
        or(
          ilike(archiveItems.searchNormalized, containsPattern(searchNorm || searchRaw.toLowerCase())),
          ilike(archiveItems.title, containsPattern(searchRaw)),
          ilike(archiveItems.originalFileName, containsPattern(searchRaw)),
        )!,
      );
    } else if (scope === 'all' || scope === 'mine') {
      whereClauses.push(
        currentFolderId
          ? eq(archiveItems.folderId, currentFolderId)
          : isNull(archiveItems.folderId),
      );
    }

    if (params.objectType && params.objectType !== 'ALL') {
      whereClauses.push(eq(archiveItems.objectType, params.objectType as ArchiveObjectType));
    }
    if (params.scriptType && params.scriptType !== 'ALL') {
      whereClauses.push(eq(archiveItems.scriptType, params.scriptType as ArchiveScriptType));
    }
    if (params.curationStatus && params.curationStatus !== 'ALL') {
      whereClauses.push(
        eq(archiveItems.curationStatus, params.curationStatus as ArchiveCurationStatus),
      );
    }
    if (params.kind && params.kind !== 'ALL') {
      whereClauses.push(eq(archiveItems.kind, params.kind as ArchiveItemKind));
    }

    const [candidateRows, allActiveForStats] = await Promise.all([
      db
        .select({
          item: archiveItems,
          ownerName: users.name,
        })
        .from(archiveItems)
        .innerJoin(users, eq(archiveItems.ownerId, users.id))
        .where(and(...whereClauses))
        .orderBy(desc(archiveItems.createdAt))
        .limit(300),
      db
        .select({
          id: archiveItems.id,
          ownerId: archiveItems.ownerId,
          visibility: archiveItems.visibility,
          minRoleLevel: archiveItems.minRoleLevel,
          masterSizeBytes: archiveItems.masterSizeBytes,
          previewSizeBytes: archiveItems.previewSizeBytes,
          deletedAt: archiveItems.deletedAt,
        })
        .from(archiveItems)
        .limit(2000),
    ]);

    const itemSharesMap = await listSharesByTargets(
      'item',
      candidateRows.map((r) => r.item.id),
    );

    const visibleItems: ArchiveItemDTO[] = [];
    for (const row of candidateRows) {
      const it = row.item;
      const shares = itemSharesMap.get(it.id) ?? [];
      const inheritedFolderShares = it.folderId ? (folderSharesMap.get(it.folderId) ?? []) : [];
      const combinedShares = [...shares, ...inheritedFolderShares];

      const resource = {
        ownerId: it.ownerId,
        visibility: it.visibility,
        minRoleLevel: it.minRoleLevel,
        shares: combinedShares,
      };

      if (scope === 'trash') {
        if (!actor.isSuperAdmin && it.ownerId !== actor.userId) continue;
      } else {
        if (!canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'view')) {
          continue;
        }
        if (scope === 'mine' && it.ownerId !== actor.userId) continue;
        if (scope === 'team' && it.visibility !== 'team') continue;
        if (scope === 'shared') {
          const isExplicitShare = combinedShares.some(
            (s) =>
              (s.subjectType === 'user' && s.subjectId === actor.userId) ||
              (s.subjectType === 'role' && actor.roleId !== null && s.subjectId === actor.roleId),
          );
          if (it.ownerId === actor.userId) continue;
          if (!isExplicitShare && it.visibility !== 'role_level') continue;
        }
      }

      visibleItems.push({
        id: it.id,
        folderId: it.folderId,
        folderName: it.folderId ? (folderMap.get(it.folderId)?.name ?? null) : null,
        ownerId: it.ownerId,
        ownerName: row.ownerName,
        title: it.title,
        description: it.description,
        originalFileName: it.originalFileName,
        mimeType: it.mimeType,
        kind: it.kind,
        masterSizeBytes: it.masterSizeBytes,
        masterSha256: it.masterSha256,
        previewSizeBytes: it.previewSizeBytes,
        thumbSizeBytes: it.thumbSizeBytes,
        hasPreview: Boolean(it.previewKey),
        hasThumb: Boolean(it.thumbKey),
        storageDriver: it.storageDriver,
        width: it.width,
        height: it.height,
        blurDataUrl: it.blurDataUrl,
        exifJson: (it.exifJson ?? {}) as ArchiveExifMetadata,
        objectType: it.objectType,
        scriptType: it.scriptType,
        curationStatus: it.curationStatus,
        collectorName: it.collectorName,
        estimatedPeriod: it.estimatedPeriod,
        foundDate: it.foundDate,
        provinceId: it.provinceId,
        regencyId: it.regencyId,
        tags: Array.isArray(it.tags) ? it.tags : [],
        visibility: it.visibility,
        minRoleLevel: it.minRoleLevel,
        shares,
        isOwn: it.ownerId === actor.userId,
        canDownloadMaster: canAccessArchiveResource(
          actor,
          resource,
          settings.teamMinRoleLevel,
          'download',
        ),
        canEdit: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'edit'),
        canDelete: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'delete'),
        canShare: canAccessArchiveResource(actor, resource, settings.teamMinRoleLevel, 'share'),
        thumbUrl: `/api/arsip/file/${it.id}?variant=thumb`,
        viewUrl: `/api/arsip/file/${it.id}?variant=view`,
        masterUrl: `/api/arsip/file/${it.id}?variant=original`,
        deletedAt: it.deletedAt ? it.deletedAt.toISOString() : null,
        createdAt: it.createdAt.toISOString(),
        updatedAt: it.updatedAt.toISOString(),
      });
    }

    // Aggregate dashboard stats without extra queries
    let accessibleCount = 0;
    let myPrivateCount = 0;
    let teamSharedCount = 0;
    let trashCount = 0;
    let totalMasterBytes = 0;
    let totalPreviewBytes = 0;

    for (const s of allActiveForStats) {
      if (s.deletedAt !== null) {
        if (actor.isSuperAdmin || s.ownerId === actor.userId) trashCount += 1;
        continue;
      }
      const isMine = s.ownerId === actor.userId;
      const isTeam = s.visibility === 'team' && actor.roleLevel >= settings.teamMinRoleLevel;
      const allowed = actor.isSuperAdmin || isMine || isTeam;
      if (allowed) {
        accessibleCount += 1;
        totalMasterBytes += s.masterSizeBytes;
        totalPreviewBytes += s.previewSizeBytes ?? 0;
      }
      if (isMine && s.visibility === 'private') myPrivateCount += 1;
      if (isTeam) teamSharedCount += 1;
    }

    return {
      isDatabaseReady: true,
      settings,
      scope,
      currentFolderId,
      breadcrumbs,
      folders: visibleSubfolders,
      items: visibleItems,
      stats: {
        accessibleCount,
        myPrivateCount,
        teamSharedCount,
        trashCount,
        totalMasterBytes,
        totalPreviewBytes,
      },
      shareUsers: allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        roleName: u.roleName ?? 'Pengguna',
      })),
      shareRoles: allRoles,
    };
  } catch {
    return {
      isDatabaseReady: false,
      settings: DEFAULT_ARCHIVE_SETTINGS,
      scope,
      currentFolderId,
      breadcrumbs: [],
      folders: [],
      items: [],
      stats: {
        accessibleCount: 0,
        myPrivateCount: 0,
        teamSharedCount: 0,
        trashCount: 0,
        totalMasterBytes: 0,
        totalPreviewBytes: 0,
      },
      shareUsers: [],
      shareRoles: [],
    };
  }
}
