export interface AiProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  defaultTextModel: string;
  defaultVisionModel: string;
  description: string;
}

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter (Multi-Model)',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultTextModel: 'google/gemini-2.5-flash',
    defaultVisionModel: 'google/gemini-2.5-flash',
    description: 'Satu API key untuk Gemini, GPT, Claude, DeepSeek, Qwen VL, dll.',
  },
  {
    id: 'openai',
    label: 'OpenAI Official',
    baseUrl: 'https://api.openai.com/v1',
    defaultTextModel: 'gpt-4o-mini',
    defaultVisionModel: 'gpt-4o',
    description: 'Akurasi tinggi & sangat stabil untuk Arab klasik serta Vision OCR.',
  },
  {
    id: 'gemini',
    label: 'Google Gemini (OpenAI-Compat)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultTextModel: 'gemini-2.5-flash',
    defaultVisionModel: 'gemini-2.5-flash',
    description: 'Sangat cepat, hemat biaya, dan kuat membaca aksara Arab/Pegon.',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultTextModel: 'deepseek-chat',
    defaultVisionModel: '',
    description: 'Biaya sangat ekonomis untuk terjemahan massal teks Arab.',
  },
  {
    id: 'groq',
    label: 'Groq (Ultra Fast)',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultTextModel: 'llama-3.3-70b-versatile',
    defaultVisionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    description: 'Latensi sangat rendah untuk terjemah real-time.',
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultTextModel: 'mistral-small-latest',
    defaultVisionModel: 'pixtral-12b-2409',
    description: 'Alternatif Eropa yang cepat & mendukung OCR Pixtral.',
  },
  {
    id: 'together',
    label: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    defaultTextModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    defaultVisionModel: 'Qwen/Qwen2.5-VL-72B-Instruct',
    description: 'Hosting model open-weights termasuk Qwen VL untuk manuskrip.',
  },
  {
    id: 'custom',
    label: 'Custom HTTPS Endpoint',
    baseUrl: '',
    defaultTextModel: '',
    defaultVisionModel: '',
    description: 'Endpoint OpenAI-compatible self-hosted/proxy wajib HTTPS.',
  },
];

const VISION_KEYWORDS = [
  'vision',
  '-vl',
  'vl-',
  'gpt-4o',
  'gpt-4.1',
  'gpt-5',
  'gemini',
  'claude-3',
  'claude-4',
  'pixtral',
  'llava',
  'omni',
  'scout',
  'maverick',
] as const;

export function isLikelyVisionModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return VISION_KEYWORDS.some((kw) => lower.includes(kw));
}

export function estimateCostMicroUsd(input: {
  promptTokens: number;
  completionTokens: number;
  inputPriceCentsPer1m: number;
  outputPriceCentsPer1m: number;
}): number {
  // 1 cent = 10,000 micro-USD. Cost_micro = tokens * price_cents * 10000 / 1_000_000 = tokens * price_cents / 100
  const inCost = (Math.max(0, input.promptTokens) * Math.max(0, input.inputPriceCentsPer1m)) / 100;
  const outCost =
    (Math.max(0, input.completionTokens) * Math.max(0, input.outputPriceCentsPer1m)) / 100;
  return Math.round(inCost + outCost);
}

export function formatMicroUsd(microUsd: number): string {
  const usd = microUsd / 1_000_000;
  if (usd === 0) return '$0.00';
  if (usd < 0.01) return `$${usd.toFixed(5)}`;
  return `$${usd.toFixed(3)}`;
}
