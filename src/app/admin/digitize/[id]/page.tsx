import { notFound, redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { DigitizeWorkspaceClient } from '@/components/features/digitize/DigitizeWorkspaceClient';
import { getDigitizationProjectWithPages } from '@/lib/dal/digitization';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import {
  getProjectOcrQueueSnapshot,
  recoverStaleProcessingPages,
} from '@/lib/digitization/ocr-queue';
import { getMaskedAiConfig } from '@/lib/services/ai-provider';
import { getEffectiveStorageConfig } from '@/lib/storage/config';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminDigitizeProjectPage({ params }: PageProps) {
  const { id } = await params;
  const access = await checkMenuPageAccess('digitize');
  if (access.status === 'unauthenticated') redirect(`/login?next=/admin/digitize/${id}`);
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Studio Digitalisasi" roleName={access.ctx.roleName} />;
  }
  await recoverStaleProcessingPages(id);
  const [data, aiConfig, storageCfg] = await Promise.all([
    getDigitizationProjectWithPages(id),
    getMaskedAiConfig(),
    getEffectiveStorageConfig(),
  ]);

  if (!data) {
    notFound();
  }

  const initialQueueSnapshot = getProjectOcrQueueSnapshot(id);
  const visionModelLabel = aiConfig
    ? (aiConfig.visionModelName?.trim() || aiConfig.modelName)
    : null;

  return (
    <DigitizeWorkspaceClient
      initialProject={data.project}
      initialPages={data.pages}
      initialQueueSnapshot={initialQueueSnapshot}
      isR2Ready={storageCfg.activeDriver === 'r2' && storageCfg.hasR2Credentials}
      visionModelLabel={visionModelLabel}
    />
  );
}
