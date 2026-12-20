import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_SETTINGS,
  siteSettingsBundleSchema,
  storageConfigUpdateSchema,
  wacanaSettingsSchema,
} from '@/lib/validators/settings';

describe('Phase 6 Site Settings & Storage Validators', () => {
  it('validates DEFAULT_SITE_SETTINGS cleanly', () => {
    const parsed = siteSettingsBundleSchema.safeParse(DEFAULT_SITE_SETTINGS);
    expect(parsed.success).toBe(true);
  });

  it('enforces safe bounds on Wacana pagination and layout', () => {
    const valid = wacanaSettingsSchema.safeParse({
      ...DEFAULT_SITE_SETTINGS.wacana,
      perPage: 12,
      layout: 'grid-3',
    });
    expect(valid.success).toBe(true);

    const invalidPerPage = wacanaSettingsSchema.safeParse({
      ...DEFAULT_SITE_SETTINGS.wacana,
      perPage: 100,
    });
    expect(invalidPerPage.success).toBe(false);
  });

  it('validates local and R2 storage driver configs safely', () => {
    const okLocal = storageConfigUpdateSchema.safeParse({
      activeDriver: 'local',
      webpQuality: 85,
      maxUploadMb: 15,
      autoFallbackLocal: true,
    });
    expect(okLocal.success).toBe(true);

    const badQuality = storageConfigUpdateSchema.safeParse({
      activeDriver: 'r2',
      webpQuality: 10,
      maxUploadMb: 15,
      autoFallbackLocal: true,
    });
    expect(badQuality.success).toBe(false);
  });
});
