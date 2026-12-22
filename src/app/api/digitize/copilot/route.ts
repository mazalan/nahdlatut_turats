import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireMenuPermission } from '@/lib/dal/rbac';
import { verifyClaimAgainstCorpus } from '@/lib/digitization/tahqiq-rag';
import type { TahqiqSourceMatch } from '@/lib/maktabah/mcp-client';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  callOpenAiCompatible,
  callOpenAiCompatibleVision,
  checkDailyQuota,
  diacritizeArabicText,
  getActiveAiConfig,
  recordAiUsage,
  translateArabicPage,
} from '@/lib/services/ai-provider';
import { enforceRateLimit } from '@/lib/security/request-limit';

export const maxDuration = 180;

const copilotSchema = z.object({
  mode: z.enum([
    'takhrij_hadis',
    'takhrij_ayat',
    'blurry_word',
    'tarjamah',
    'lughah',
    'crop_ocr',
    'tasykil',
    'translate',
    'chat',
  ]),
  projectId: z.string().trim().min(2).max(120),
  pageId: z.string().trim().max(120).optional(),
  scriptType: z.enum(['arab', 'pegon', 'jawi']).default('arab'),
  selectedText: z.string().max(8000).default(''),
  pageContext: z.string().max(12_000).default(''),
  question: z.string().max(1200).optional(),
  translationStyle: z.enum(['modern_id', 'tahqiq_pesantren']).default('tahqiq_pesantren'),
  croppedImageDataUrl: z
    .string()
    .max(6_000_000)
    .regex(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/, 'Format gambar potongan tidak valid')
    .optional(),
});

function formatSourcesForPrompt(sources: TahqiqSourceMatch[]): string {
  if (sources.length === 0) {
    return 'TIDAK DITEMUKAN sumber verbatim dari MCP Shamela/Turath/Maktabah Lokal untuk kueri ini.';
  }
  return sources
    .slice(0, 6)
    .map(
      (s, i) =>
        `[${i + 1}] (${s.provider.toUpperCase()}) ${s.citationAr} — ${s.authorNameAr}\nCuplikan: ${s.snippetAr}`,
    )
    .join('\n\n');
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');
    const limited = await enforceRateLimit(request, 'digitizeAiPerUser', actor.userId);
    if (limited) return limited;
    const body: unknown = await request.json();
    const parsed = copilotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan Asisten Muhaqqiq tidak valid.' },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const config = await getActiveAiConfig();
    if (!config) {
      return NextResponse.json(
        { error: 'Provider AI belum diaktifkan di /admin/settings/ai.' },
        { status: 503 },
      );
    }

    const quotaCap = actor.roleLevel >= 80 ? Math.max(config.dailyQuotaPerUser * 10, 250) : config.dailyQuotaPerUser;
    const okQuota = await checkDailyQuota(actor.userId, quotaCap);
    if (!okQuota) {
      return NextResponse.json({ error: `Kuota harian AI (${quotaCap}/hari) tercapai.` }, { status: 429 });
    }

    // 1. CROP OCR (Vision AI on user-selected bounding box!)
    if (d.mode === 'crop_ocr') {
      if (!d.croppedImageDataUrl) {
        return NextResponse.json({ error: 'Potongan gambar belum dikirim.' }, { status: 400 });
      }
      const vision = await callOpenAiCompatibleVision(config, {
        scriptType: d.scriptType,
        imageDataUrl: d.croppedImageDataUrl,
      });
      await recordAiUsage({
        userId: actor.userId,
        feature: 'ocr',
        bookId: d.projectId,
        pageId: d.pageId ?? null,
        modelUsed: vision.modelUsed,
        promptTokens: vision.promptTokens,
        completionTokens: vision.completionTokens,
      });
      const text = [vision.parsed.headingAr, vision.parsed.matanAr, vision.parsed.syarahAr, vision.parsed.footnotesAr]
        .filter(Boolean)
        .join('\n');
      return NextResponse.json(
        {
          answer: text || 'Tidak terdeteksi teks pada area potongan tersebut.',
          insertText: text,
          verified: true,
          sources: [],
        },
        { status: 200 },
      );
    }

    // 2. SAFE TASYKIL (Consonant-integrity verified)
    if (d.mode === 'tasykil') {
      const target = d.selectedText.trim() || d.pageContext.trim();
      if (!target) {
        return NextResponse.json({ error: 'Pilih teks Arab terlebih dahulu.' }, { status: 400 });
      }
      const res = await diacritizeArabicText(config, target.slice(0, 3500));
      await recordAiUsage({
        userId: actor.userId,
        feature: 'diacritize',
        bookId: d.projectId,
        pageId: d.pageId ?? null,
        modelUsed: config.modelName,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      });
      return NextResponse.json(
        { answer: res.diacritizedText, insertText: res.diacritizedText, verified: true, sources: [] },
        { status: 200 },
      );
    }

    // 3. FAST TRANSLATION
    if (d.mode === 'translate') {
      const target = d.selectedText.trim() || d.pageContext.trim();
      if (!target) {
        return NextResponse.json({ error: 'Tidak ada teks untuk diterjemahkan.' }, { status: 400 });
      }
      const res = await translateArabicPage(config, target.slice(0, 4500), d.translationStyle);
      await recordAiUsage({
        userId: actor.userId,
        feature: 'translate',
        bookId: d.projectId,
        pageId: d.pageId ?? null,
        modelUsed: config.modelName,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      });
      return NextResponse.json(
        { answer: res.translatedText, verified: true, sources: [] },
        { status: 200 },
      );
    }

    // 4. GROUNDED MCP PHILOLOGY MODES (Shamela + Turath + Local FIRST -> AI analyzes ONLY grounded facts!)
    const scopeMap = {
      takhrij_hadis: 'hadis',
      takhrij_ayat: 'tafsir',
      blurry_word: 'all',
      tarjamah: 'tarajim',
      lughah: 'lughah',
      chat: 'all',
    } as const;

    const searchSeed = (d.selectedText.trim() || d.question?.trim() || '').slice(0, 220);
    const corpus = searchSeed
      ? await verifyClaimAgainstCorpus({
          query: searchSeed,
          scope: scopeMap[d.mode],
        })
      : { verified: false, sources: [] as TahqiqSourceMatch[], query: '', normalizedQuery: '', providerCounts: { shamela: 0, turath: 0, local: 0 } };

    const groundedEvidence = formatSourcesForPrompt(corpus.sources);

    const modeInstructions: Readonly<Record<keyof typeof scopeMap, string>> = {
      takhrij_hadis:
        'Lakukan takhrij hadis/atsar berdasarkan BUKTI KORPUS SHAMELA/TURATH di bawah. Sebutkan hanya kitab, jilid, dan halaman yang ada pada bukti. Jika bukti kosong, nyatakan jujur belum terverifikasi di korpus dan sarankan kata kunci pencarian Arab yang lebih pendek. Sertakan usulan catatan kaki Arab singkat siap tempel ke Apparatus Criticus.',
      takhrij_ayat:
        'Identifikasi ayat Al-Qur’an (nama surat & nomor ayat) beserta verifikasi rasm Utsmani dan ringkasan tafsir dari BUKTI KORPUS di bawah. Jangan mengarang nomor jilid/halaman di luar bukti.',
      blurry_word:
        'Pentashih kesulitan membaca kata buram/terpotong pada manuskrip. Bandingkan teks manuskrip dengan BUKTI KORPUS paralel di bawah. Berikan maksimal 3 kandidat bacaan paling sahih (dengan harakat) beserta alasan filologis singkat.',
      tarjamah:
        'Susun biografi ringkas tokoh ulama/rawi (tarjamah a’lam: nama lengkap, tahun wafat H, karya/peran utama) untuk catatan kaki tahqiq berdasarkan BUKTI KORPUS di bawah.',
      lughah:
        'Jelaskan makna istilah fikih/lughah/Pegon klasik ini secara ringkas untuk ta’liq tahqiq berdasarkan BUKTI KORPUS di bawah.',
      chat:
        'Jawab pertanyaan muhaqqiq secara ilmiah, ringkas, dan akurat. Gunakan BUKTI KORPUS di bawah bila relevan dan JANGAN PERNAH mengarang nomor hadis atau halaman kitab di luar bukti.',
    };

    const systemPrompt = [
      'Anda adalah Asisten Muhaqqiq & Filolog Islam Nusantara senior untuk Nahdlatut Turats.',
      'ATURAN ANTI-HALUSINASI KETAT: Dilarang keras mengarang nama kitab, nomor jilid, nomor halaman, atau nomor hadis yang tidak tertulis pada BUKTI KORPUS NYATA di bawah. Jika bukti tidak ditemukan, katakan secara eksplisit "Belum terverifikasi di korpus Shamela/Turath".',
      modeInstructions[d.mode],
    ].join('\n');

    const userPrompt = [
      `Aksara naskah: ${d.scriptType.toUpperCase()}`,
      d.selectedText.trim() ? `Teks yang disorot:\n${d.selectedText.trim()}` : '',
      d.question?.trim() ? `Pertanyaan Muhaqqiq:\n${d.question.trim()}` : '',
      d.pageContext.trim() ? `Konteks halaman aktif (ringkas):\n${d.pageContext.trim().slice(0, 1800)}` : '',
      `=== BUKTI KORPUS NYATA (MCP SHAMELA + TURATH + LOKAL) ===\n${groundedEvidence}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const aiRes = await callOpenAiCompatible(config, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    await recordAiUsage({
      userId: actor.userId,
      feature: 'translate',
      bookId: d.projectId,
      pageId: d.pageId ?? null,
      modelUsed: config.modelName,
      promptTokens: aiRes.promptTokens,
      completionTokens: aiRes.completionTokens,
    });

    return NextResponse.json(
      {
        answer: aiRes.text,
        verified: corpus.verified,
        sources: corpus.sources,
      },
      { status: 200 },
    );
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Asisten AI Muhaqqiq gagal merespons.' },
      { status: 502 },
    );
  }
}
