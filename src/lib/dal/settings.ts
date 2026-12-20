import 'server-only';
import { unstable_noStore as noStore } from 'next/cache';
import { db } from '@/db';
import { siteSettings } from '@/db/schema';
import {
  appearanceSettingsSchema,
  DEFAULT_SITE_SETTINGS,
  generalSettingsSchema,
  homeSettingsSchema,
  seoSystemSettingsSchema,
  wacanaSettingsSchema,
  type SiteSettingsBundle,
} from '@/lib/validators/settings';

function mergeSection<T extends Record<string, unknown>>(
  defaults: T,
  incoming: unknown,
  parser: { safeParse: (data: unknown) => { success: boolean; data?: T } },
): T {
  if (!incoming || typeof incoming !== 'object') return defaults;
  const merged = { ...defaults, ...(incoming as Record<string, unknown>) };
  const parsed = parser.safeParse(merged);
  return parsed.success && parsed.data ? parsed.data : defaults;
}

export async function getSiteSettings(options?: { fresh?: boolean }): Promise<SiteSettingsBundle> {
  if (options?.fresh) noStore();

  try {
    const rows = await db
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings);

    if (rows.length === 0) return DEFAULT_SITE_SETTINGS;

    const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));

    return {
      general: mergeSection(
        DEFAULT_SITE_SETTINGS.general,
        map.get('general'),
        generalSettingsSchema,
      ),
      home: mergeSection(DEFAULT_SITE_SETTINGS.home, map.get('home'), homeSettingsSchema),
      wacana: mergeSection(DEFAULT_SITE_SETTINGS.wacana, map.get('wacana'), wacanaSettingsSchema),
      appearance: mergeSection(
        DEFAULT_SITE_SETTINGS.appearance,
        map.get('appearance'),
        appearanceSettingsSchema,
      ),
      seo: mergeSection(DEFAULT_SITE_SETTINGS.seo, map.get('seo'), seoSystemSettingsSchema),
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}
