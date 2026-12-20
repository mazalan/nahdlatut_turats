import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { DigitizeProjectsClient } from '@/components/features/digitize/DigitizeProjectsClient';
import { listDigitizationProjects } from '@/lib/dal/digitization';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getMaskedAiConfig } from '@/lib/services/ai-provider';
import { isR2Configured } from '@/lib/storage/r2';

export const dynamic = 'force-dynamic';

export default async function AdminDigitizePage() {
  const access = await checkMenuPageAccess('digitize');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/digitize');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Studio Digitalisasi" roleName={access.ctx.roleName} />;
  }
  const [{ isDatabaseLive, projects }, aiConfig] = await Promise.all([
    listDigitizationProjects(),
    getMaskedAiConfig(),
  ]);

  const visionModelLabel = aiConfig
    ? (aiConfig.visionModelName?.trim() || aiConfig.modelName)
    : null;

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Khazanah &amp; Turats · OCR Vision
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Studio Digitalisasi Kitab
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Khidmah konversi scan kitab tua &amp; manuskrip langka (Arab, Pegon, Jawi) ke teks
          digital ter-tashih siap terbit di Maktabah.
        </p>
      </div>

      <DigitizeProjectsClient
        isDatabaseLive={isDatabaseLive}
        isR2Ready={isR2Configured()}
        visionModelLabel={visionModelLabel}
        projects={projects}
      />
    </div>
  );
}
