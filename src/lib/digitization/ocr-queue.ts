import 'server-only';
import { readFile, unlink } from 'node:fs/promises';
import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '@/db';
import { digitizationPages, digitizationProjects } from '@/db/schema';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { writeAuditLog } from '@/lib/dal/rbac';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import {
  callOpenAiCompatibleVision,
  checkDailyQuota,
  getActiveAiConfig,
  recordAiUsage,
} from '@/lib/services/ai-provider';
import { deleteR2Object, isR2Configured, readR2ObjectAsDataUrl } from '@/lib/storage/r2';
import { composeUnifiedArabicText } from '@/lib/validators/digitization';

export interface OcrQueueSnapshot {
  running: boolean;
  activePageIds: string[];
  queuedPageIds: string[];
  activePageNumber: number | null;
  totalEnqueued: number;
  completedCount: number;
  failedCount: number;
  startedAt: number | null;
}

interface ActiveJobEntry {
  pageId: string;
  projectId: string;
  pageNumber: number;
  startedAt: number;
  controller: AbortController;
}

interface ProjectQueueState {
  projectId: string;
  pendingPageIds: string[];
  activePageId: string | null;
  activePageNumber: number | null;
  totalEnqueued: number;
  completedCount: number;
  failedCount: number;
  actorUserId: string;
  roleLevel: number;
  cancelled: boolean;
  running: boolean;
  startedAt: number;
}

interface OcrQueueRegistry {
  activeJobs: Map<string, ActiveJobEntry>;
  projectQueues: Map<string, ProjectQueueState>;
}

const globalForOcrQueue = globalThis as typeof globalThis & {
  __ntOcrQueueRegistry?: OcrQueueRegistry;
};

function getRegistry(): OcrQueueRegistry {
  if (!globalForOcrQueue.__ntOcrQueueRegistry) {
    globalForOcrQueue.__ntOcrQueueRegistry = {
      activeJobs: new Map(),
      projectQueues: new Map(),
    };
  }
  return globalForOcrQueue.__ntOcrQueueRegistry;
}

async function optimizeBufferForVision(rawBuf: Buffer): Promise<string> {
  try {
    const optimized = await sharp(rawBuf)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();
    return `data:image/jpeg;base64,${optimized.toString('base64')}`;
  } catch {
    return `data:image/webp;base64,${rawBuf.toString('base64')}`;
  }
}

async function loadScanImageDataUrl(storageKey: string): Promise<string> {
  if (storageKey.startsWith('local/')) {
    const absPath = resolveSafeLocalUploadPath(storageKey.split('/'));
    if (!absPath) {
      throw new Error('Path file lokal tidak valid.');
    }
    const buf = await readFile(absPath);
    return optimizeBufferForVision(buf);
  }
  if (!isR2Configured()) {
    throw new Error('File berada di R2 tetapi kredensial R2 belum dikonfigurasi.');
  }
  const r2DataUrl = await readR2ObjectAsDataUrl(storageKey);
  const commaIdx = r2DataUrl.indexOf(',');
  if (commaIdx !== -1) {
    const rawBuf = Buffer.from(r2DataUrl.slice(commaIdx + 1), 'base64');
    return optimizeBufferForVision(rawBuf);
  }
  return r2DataUrl;
}

export async function deletePhysicalScanFile(storageKey: string): Promise<void> {
  if (!storageKey) return;
  if (storageKey.startsWith('local/')) {
    const absPath = resolveSafeLocalUploadPath(storageKey.split('/'));
    if (!absPath) return;
    try {
      await unlink(absPath);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException | null)?.code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }
    return;
  }
  if (isR2Configured()) {
    await deleteR2Object(storageKey);
  }
}

export function getProjectOcrQueueSnapshot(projectId: string): OcrQueueSnapshot {
  const reg = getRegistry();
  const state = reg.projectQueues.get(projectId);
  const activeForProject: ActiveJobEntry[] = [];
  for (const job of reg.activeJobs.values()) {
    if (job.projectId === projectId) activeForProject.push(job);
  }

  if (!state) {
    return {
      running: activeForProject.length > 0,
      activePageIds: activeForProject.map((j) => j.pageId),
      queuedPageIds: [],
      activePageNumber: activeForProject[0]?.pageNumber ?? null,
      totalEnqueued: activeForProject.length,
      completedCount: 0,
      failedCount: 0,
      startedAt: activeForProject[0]?.startedAt ?? null,
    };
  }

  return {
    running: state.running || activeForProject.length > 0,
    activePageIds: activeForProject.map((j) => j.pageId),
    queuedPageIds: [...state.pendingPageIds],
    activePageNumber: state.activePageNumber ?? activeForProject[0]?.pageNumber ?? null,
    totalEnqueued: state.totalEnqueued,
    completedCount: state.completedCount,
    failedCount: state.failedCount,
    startedAt: state.startedAt,
  };
}

/**
 * Recovers pages stuck in 'processing' in PostgreSQL if the Node server
 * restarted mid-job (not present in in-memory activeJobs and older than 20s).
 */
export async function recoverStaleProcessingPages(projectId: string): Promise<number> {
  const reg = getRegistry();
  const activeIds = new Set<string>();
  for (const job of reg.activeJobs.values()) {
    if (job.projectId === projectId) activeIds.add(job.pageId);
  }
  const queueState = reg.projectQueues.get(projectId);
  if (queueState) {
    if (queueState.activePageId) activeIds.add(queueState.activePageId);
    for (const id of queueState.pendingPageIds) activeIds.add(id);
  }

  const staleThreshold = new Date(Date.now() - 20_000);
  const stuckRows = await db
    .select({ id: digitizationPages.id })
    .from(digitizationPages)
    .where(
      and(
        eq(digitizationPages.projectId, projectId),
        eq(digitizationPages.status, 'processing'),
        lt(digitizationPages.updatedAt, staleThreshold),
      ),
    );

  const toRecover = stuckRows.map((r) => r.id).filter((id) => !activeIds.has(id));
  if (toRecover.length === 0) return 0;

  await db
    .update(digitizationPages)
    .set({
      status: 'queued',
      errorMessage: 'Proses OCR terhenti karena server dimulai ulang. Silakan jalankan ulang.',
      updatedAt: new Date(),
    })
    .where(inArray(digitizationPages.id, toRecover));

  await recalculateProjectCounters(projectId);
  return toRecover.length;
}

async function processSinglePageInBackground(
  pageId: string,
  actorUserId: string,
  roleLevel: number,
  state: ProjectQueueState,
): Promise<'ok' | 'failed' | 'cancelled'> {
  const reg = getRegistry();

  const [row] = await db
    .select({
      id: digitizationPages.id,
      projectId: digitizationPages.projectId,
      pageNumber: digitizationPages.pageNumber,
      imageR2Key: digitizationPages.imageR2Key,
      scriptType: digitizationProjects.scriptType,
    })
    .from(digitizationPages)
    .innerJoin(digitizationProjects, eq(digitizationPages.projectId, digitizationProjects.id))
    .where(eq(digitizationPages.id, pageId))
    .limit(1);

  if (!row) {
    return 'failed';
  }

  const controller = new AbortController();
  const jobEntry: ActiveJobEntry = {
    pageId: row.id,
    projectId: row.projectId,
    pageNumber: row.pageNumber,
    startedAt: Date.now(),
    controller,
  };
  reg.activeJobs.set(row.id, jobEntry);
  state.activePageId = row.id;
  state.activePageNumber = row.pageNumber;

  try {
    if (state.cancelled) {
      await db
        .update(digitizationPages)
        .set({ status: 'queued', errorMessage: null, updatedAt: new Date() })
        .where(eq(digitizationPages.id, row.id));
      return 'cancelled';
    }

    const config = await getActiveAiConfig();
    if (!config) {
      throw new Error('Provider AI / Vision belum diaktifkan di /admin/settings/ai.');
    }

    const ocrDailyCap =
      roleLevel >= 80
        ? Math.max(config.dailyQuotaPerUser * 10, 250)
        : config.dailyQuotaPerUser;
    const withinQuota = await checkDailyQuota(actorUserId, ocrDailyCap);
    if (!withinQuota) {
      throw new Error(`Kuota harian AI (${ocrDailyCap}/hari) telah tercapai.`);
    }

    await db
      .update(digitizationPages)
      .set({ status: 'processing', errorMessage: null, updatedAt: new Date() })
      .where(eq(digitizationPages.id, row.id));

    const imageDataUrl = await loadScanImageDataUrl(row.imageR2Key);
    const vision = await callOpenAiCompatibleVision(config, {
      scriptType: row.scriptType,
      imageDataUrl,
      signal: controller.signal,
    });

    // Guard against page deleted or job cancelled while waiting for AI
    if (controller.signal.aborted || state.cancelled) {
      await db
        .update(digitizationPages)
        .set({ status: 'queued', errorMessage: null, updatedAt: new Date() })
        .where(eq(digitizationPages.id, row.id));
      await recalculateProjectCounters(row.projectId);
      return 'cancelled';
    }

    const unified = composeUnifiedArabicText({
      headingAr: vision.parsed.headingAr,
      matanAr: vision.parsed.matanAr,
      syarahAr: vision.parsed.syarahAr,
      footnotesAr: vision.parsed.footnotesAr,
    });

    await db
      .update(digitizationPages)
      .set({
        status: 'ocr_done',
        headingAr: vision.parsed.headingAr,
        matanAr: vision.parsed.matanAr,
        syarahAr: vision.parsed.syarahAr,
        footnotesAr: vision.parsed.footnotesAr,
        unifiedTextAr: unified || vision.parsed.syarahAr,
        rawOcrSnapshot: unified || vision.parsed.syarahAr,
        uncertainWords: vision.parsed.uncertainWords,
        ocrModelUsed: vision.modelUsed,
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(digitizationPages.id, row.id));

    await recordAiUsage({
      userId: actorUserId,
      feature: 'ocr',
      bookId: row.projectId,
      pageId: row.id,
      modelUsed: vision.modelUsed,
      promptTokens: vision.promptTokens,
      completionTokens: vision.completionTokens,
    });

    await recalculateProjectCounters(row.projectId);

    await writeAuditLog({
      actorId: actorUserId,
      action: 'digitize.ocr_page',
      targetType: 'digitization_pages',
      targetId: row.id,
      metadata: `project=${row.projectId}, page=${row.pageNumber}, model=${vision.modelUsed}`,
    });

    return 'ok';
  } catch (err: unknown) {
    const wasAborted =
      controller.signal.aborted ||
      state.cancelled ||
      (err instanceof Error && err.name === 'AbortError');
    const message = wasAborted
      ? null
      : (err instanceof Error ? err.message : 'Vision OCR gagal memproses halaman.').slice(0, 260);

    await db
      .update(digitizationPages)
      .set({
        status: wasAborted ? 'queued' : 'failed',
        errorMessage: message,
        updatedAt: new Date(),
      })
      .where(eq(digitizationPages.id, row.id));

    await recalculateProjectCounters(row.projectId);
    return wasAborted ? 'cancelled' : 'failed';
  } finally {
    reg.activeJobs.delete(row.id);
    if (state.activePageId === row.id) {
      state.activePageId = null;
      state.activePageNumber = null;
    }
  }
}

async function drainProjectQueue(projectId: string): Promise<void> {
  const reg = getRegistry();
  const state = reg.projectQueues.get(projectId);
  if (!state || state.running) return;

  state.running = true;
  try {
    while (!state.cancelled && state.pendingPageIds.length > 0) {
      const nextPageId = state.pendingPageIds.shift();
      if (!nextPageId) break;

      const outcome = await processSinglePageInBackground(
        nextPageId,
        state.actorUserId,
        state.roleLevel,
        state,
      );
      if (outcome === 'ok') state.completedCount += 1;
      else if (outcome === 'failed') state.failedCount += 1;
      else if (outcome === 'cancelled') break;
    }
  } finally {
    state.running = false;
    state.activePageId = null;
    state.activePageNumber = null;
    if (state.pendingPageIds.length === 0 || state.cancelled) {
      reg.projectQueues.delete(projectId);
    }
  }
}

export async function enqueueOcrPages(input: {
  projectId: string;
  pageIds?: string[];
  mode?: 'single' | 'batch';
  actorUserId: string;
  roleLevel: number;
}): Promise<{ queuedCount: number; snapshot: OcrQueueSnapshot }> {
  const config = await getActiveAiConfig();
  if (!config) {
    throw new Error('Provider AI / Vision belum diaktifkan di /admin/settings/ai.');
  }

  const ocrDailyCap =
    input.roleLevel >= 80
      ? Math.max(config.dailyQuotaPerUser * 10, 250)
      : config.dailyQuotaPerUser;
  const withinQuota = await checkDailyQuota(input.actorUserId, ocrDailyCap);
  if (!withinQuota) {
    throw new Error(`Kuota harian AI (${ocrDailyCap}/hari) telah tercapai.`);
  }

  let targetIds: string[] = [];
  if (input.pageIds && input.pageIds.length > 0) {
    const rows = await db
      .select({ id: digitizationPages.id })
      .from(digitizationPages)
      .where(
        and(
          eq(digitizationPages.projectId, input.projectId),
          inArray(digitizationPages.id, input.pageIds),
        ),
      )
      .orderBy(asc(digitizationPages.pageNumber));
    targetIds = rows.map((r) => r.id);
  } else {
    const rows = await db
      .select({ id: digitizationPages.id, status: digitizationPages.status })
      .from(digitizationPages)
      .where(eq(digitizationPages.projectId, input.projectId))
      .orderBy(asc(digitizationPages.pageNumber));
    targetIds = rows
      .filter((r) => r.status === 'queued' || r.status === 'failed')
      .map((r) => r.id);
  }

  if (targetIds.length === 0) {
    return { queuedCount: 0, snapshot: getProjectOcrQueueSnapshot(input.projectId) };
  }

  const reg = getRegistry();
  let state = reg.projectQueues.get(input.projectId);
  if (!state) {
    state = {
      projectId: input.projectId,
      pendingPageIds: [],
      activePageId: null,
      activePageNumber: null,
      totalEnqueued: 0,
      completedCount: 0,
      failedCount: 0,
      actorUserId: input.actorUserId,
      roleLevel: input.roleLevel,
      cancelled: false,
      running: false,
      startedAt: Date.now(),
    };
    reg.projectQueues.set(input.projectId, state);
  } else {
    state.cancelled = false;
    state.actorUserId = input.actorUserId;
    state.roleLevel = input.roleLevel;
  }

  let added = 0;
  for (const id of targetIds) {
    if (state.activePageId === id || state.pendingPageIds.includes(id)) continue;
    state.pendingPageIds.push(id);
    state.totalEnqueued += 1;
    added += 1;
  }

  // Mark the first queued page as 'processing' immediately so UI reflects live status
  const firstId = state.activePageId ?? state.pendingPageIds[0];
  if (firstId) {
    await db
      .update(digitizationPages)
      .set({ status: 'processing', errorMessage: null, updatedAt: new Date() })
      .where(eq(digitizationPages.id, firstId));
  }

  // Fire background loop detached from the HTTP request lifecycle
  void drainProjectQueue(input.projectId);

  return {
    queuedCount: added,
    snapshot: getProjectOcrQueueSnapshot(input.projectId),
  };
}

export async function cancelOcrJobs(input: {
  projectId: string;
  pageId?: string;
}): Promise<{ cancelledCount: number; snapshot: OcrQueueSnapshot }> {
  const reg = getRegistry();
  const state = reg.projectQueues.get(input.projectId);
  let cancelledCount = 0;

  if (input.pageId) {
    if (state) {
      const before = state.pendingPageIds.length;
      state.pendingPageIds = state.pendingPageIds.filter((id) => id !== input.pageId);
      cancelledCount += before - state.pendingPageIds.length;
    }
    const active = reg.activeJobs.get(input.pageId);
    if (active) {
      active.controller.abort(new DOMException('OCR dibatalkan oleh pengguna.', 'AbortError'));
      cancelledCount += 1;
    }
    await db
      .update(digitizationPages)
      .set({ status: 'queued', errorMessage: null, updatedAt: new Date() })
      .where(
        and(
          eq(digitizationPages.id, input.pageId),
          eq(digitizationPages.status, 'processing'),
        ),
      );
  } else {
    if (state) {
      state.cancelled = true;
      cancelledCount += state.pendingPageIds.length;
      state.pendingPageIds = [];
    }
    for (const job of reg.activeJobs.values()) {
      if (job.projectId === input.projectId) {
        job.controller.abort(new DOMException('Antrean OCR dihentikan oleh pengguna.', 'AbortError'));
        cancelledCount += 1;
      }
    }
    await db
      .update(digitizationPages)
      .set({ status: 'queued', errorMessage: null, updatedAt: new Date() })
      .where(
        and(
          eq(digitizationPages.projectId, input.projectId),
          eq(digitizationPages.status, 'processing'),
        ),
      );
  }

  await recalculateProjectCounters(input.projectId);
  return {
    cancelledCount,
    snapshot: getProjectOcrQueueSnapshot(input.projectId),
  };
}
