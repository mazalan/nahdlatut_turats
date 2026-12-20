import { describe, expect, it } from 'vitest';
import { estimateCostMicroUsd, formatMicroUsd, isLikelyVisionModel } from '@/lib/ai/presets';
import { formatProvinceDisplay, normalizeProvinceKey } from '@/lib/geo/province-match';

describe('AI Operations Helpers', () => {
  it('detects vision-capable models accurately', () => {
    expect(isLikelyVisionModel('google/gemini-2.5-flash')).toBe(true);
    expect(isLikelyVisionModel('gpt-4o-mini')).toBe(true);
    expect(isLikelyVisionModel('Qwen/Qwen2.5-VL-72B-Instruct')).toBe(true);
    expect(isLikelyVisionModel('deepseek-chat')).toBe(false);
  });

  it('computes estimated token costs in micro-USD without float drift', () => {
    // 100,000 prompt @ $0.15/1M + 50,000 completion @ $0.60/1M = $0.015 + $0.030 = $0.045 = 45,000 micro-USD
    const micro = estimateCostMicroUsd({
      promptTokens: 100_000,
      completionTokens: 50_000,
      inputPriceCentsPer1m: 15,
      outputPriceCentsPer1m: 60,
    });
    expect(micro).toBe(45_000);
    expect(formatMicroUsd(micro)).toBe('$0.045');
    expect(formatMicroUsd(0)).toBe('$0.00');
  });
});

describe('Province Name Normalizer', () => {
  it('maps historical GeoJSON aliases to canonical PostgreSQL province names', () => {
    expect(normalizeProvinceKey('DI. ACEH')).toBe('ACEH');
    expect(normalizeProvinceKey('PROBANTEN')).toBe('BANTEN');
    expect(normalizeProvinceKey('NUSATENGGARA BARAT')).toBe('NUSA TENGGARA BARAT');
    expect(normalizeProvinceKey('Provinsi Jawa Timur')).toBe('JAWA TIMUR');
    expect(normalizeProvinceKey('DAERAH ISTIMEWA YOGYAKARTA')).toBe('DI YOGYAKARTA');
    expect(normalizeProvinceKey('IRIAN JAYA TIMUR')).toBe('PAPUA');
    expect(formatProvinceDisplay('DI YOGYAKARTA')).toBe('DI Yogyakarta');
    expect(formatProvinceDisplay('JAWA TIMUR')).toBe('Jawa Timur');
  });
});
