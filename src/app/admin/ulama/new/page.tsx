import { UlamaEditorClient } from '@/components/features/UlamaEditorClient';
import { getAdminUlamaOptions } from '@/lib/dal/ulama';

export const dynamic = 'force-dynamic';

export default async function NewAdminUlamaPage() {
  const options = await getAdminUlamaOptions();
  return <UlamaEditorClient ulamaOptions={options} />;
}
