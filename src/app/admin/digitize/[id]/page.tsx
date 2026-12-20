import { notFound } from 'next/navigation';
import { DigitizeWorkspaceClient } from '@/components/features/digitize/DigitizeWorkspaceClient';
import { getDigitizationProjectWithPages } from '@/lib/dal/digitization';
import { getMaskedAiConfig } from '@/lib/services/ai-provider';
import { isR2Configured } from '@/lib/storage/r2';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminDigitizeProjectPage({ params }: PageProps) {
  const { id } = await params;
  const [data, aiConfig] = await Promise.all([
    getDigitizationProjectWithPages(id),
    getMaskedAiConfig(),
  ]);

  if (!data) {
    notFound();
  }

  const visionModelLabel = aiConfig
    ? (aiConfig.visionModelName?.trim() || aiConfig.modelName)
    : null;

  return (
    <DigitizeWorkspaceClient
      initialProject={data.project}
      initialPages={data.pages}
      isR2Ready={isR2Configured()}
      visionModelLabel={visionModelLabel}
    />
  );
}
