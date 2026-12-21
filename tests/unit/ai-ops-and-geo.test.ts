import { describe, expect, it } from 'vitest';
import { estimateCostMicroUsd, formatMicroUsd, isLikelyVisionModel } from '@/lib/ai/presets';
import {
  AI_TOKEN_FLOORS,
  buildEmptyAiResponseError,
  computeEscalatedTokenBudget,
  computeSafeTokenBudget,
  createSseAccumulator,
  extractChatCompletionText,
  feedSseDataLine,
  finalizeSseAccumulator,
  formatAiFetchError,
} from '@/lib/ai/response-parser';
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

  it('extracts text across string, content-part arrays, inline <think> tags, and reasoning models', () => {
    // Inline <think> tag (e.g. MiniMax / DeepSeek / Qwen)
    const thinkRes = extractChatCompletionText({
      choices: [
        {
          message: { content: '<think>User asked for OK.</think>\nOK' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 8 },
    });
    expect(thinkRes.text).toBe('OK');
    expect(thinkRes.reasoning).toBe('User asked for OK.');
    expect(thinkRes.usedReasoningFallback).toBe(false);

    // Content parts array
    const partsRes = extractChatCompletionText({
      choices: [
        {
          message: {
            content: [
              { type: 'reasoning', text: 'internal step' },
              { type: 'text', text: 'Hasil terjemahan kitab.' },
            ],
          },
          finish_reason: 'stop',
        },
      ],
    });
    expect(partsRes.text).toBe('Hasil terjemahan kitab.');
    expect(partsRes.reasoning).toBe('internal step');

    // Reasoning model exhausting max_tokens (content empty, reasoning_content filled)
    const truncatedPayload = {
      choices: [
        {
          message: { content: '', reasoning_content: 'Thinking about replying OK...' },
          finish_reason: 'length',
        },
      ],
      usage: { prompt_tokens: 313, completion_tokens: 16 },
    };
    const strictRes = extractChatCompletionText(truncatedPayload);
    expect(strictRes.text).toBe('');
    expect(buildEmptyAiResponseError(strictRes)).toContain('max_tokens');

    const fallbackRes = extractChatCompletionText(truncatedPayload, {
      allowReasoningFallback: true,
    });
    expect(fallbackRes.text).toBe('Thinking about replying OK...');
    expect(fallbackRes.usedReasoningFallback).toBe(true);
  });

  it('enforces safe token floors and automatic escalation caps for reasoning OCR & text models', () => {
    expect(computeSafeTokenBudget(2000, AI_TOKEN_FLOORS.visionOcr)).toBe(8192);
    expect(computeSafeTokenBudget(12000, AI_TOKEN_FLOORS.visionOcr)).toBe(12000);
    expect(computeSafeTokenBudget(100_000, AI_TOKEN_FLOORS.visionOcr)).toBe(65_536);

    expect(computeEscalatedTokenBudget(8192, 16_384)).toBe(16_384);
    expect(computeEscalatedTokenBudget(20_000, 16_384)).toBe(32_768);
    expect(computeEscalatedTokenBudget(32_768, 16_384)).toBeNull();
  });

  it('assembles SSE streaming chunks with reasoning_content, <think> tags, and usage', () => {
    const acc = createSseAccumulator();
    const lines = [
      'data: {"choices":[{"delta":{"reasoning_content":"Reading line 1..."}}]}',
      'data: {"choices":[{"delta":{"content":"<think>check</think>{\\"syarahAr\\":\\"بسم الله\\"}"}}]}',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":420,"completion_tokens":35}}',
      'data: [DONE]',
    ];
    for (const l of lines) {
      feedSseDataLine(acc, l);
    }
    const result = finalizeSseAccumulator(acc);
    expect(result.text).toBe('{"syarahAr":"بسم الله"}');
    expect(result.reasoning).toContain('Reading line 1...');
    expect(result.finishReason).toBe('stop');
    expect(result.promptTokens).toBe(420);
    expect(result.completionTokens).toBe(35);

    const timeoutMsg = formatAiFetchError(new DOMException('The operation was aborted due to timeout', 'TimeoutError'), 150);
    expect(timeoutMsg).toContain('150 detik');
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
