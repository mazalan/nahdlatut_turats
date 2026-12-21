import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminContextOrNull } from '@/lib/dal/rbac';
import { validateAiBaseUrl } from '@/lib/security/ssrf';
import { detectProviderModels } from '@/lib/services/ai-ops';

const ASCII_KEY_REGEX = /^[\x21-\x7E]+$/;

const detectSchema = z.object({
  profileId: z.string().trim().min(1).max(120).optional(),
  baseUrl: z.string().trim().min(8).max(260),
  apiKey: z
    .string()
    .trim()
    .max(400)
    .refine((val) => val.length === 0 || ASCII_KEY_REGEX.test(val), {
      message:
        'API Key mengandung karakter non-ASCII (misal tanda "…" hasil salin terpotong atau spasi). Salin ulang API Key utuh dari dashboard provider.',
    })
    .optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
  }
  if (ctx.roleLevel < 100 && ctx.role !== 'super_admin') {
    return NextResponse.json(
      { error: 'Hanya Super Admin yang dapat mendeteksi daftar model AI.' },
      { status: 403 },
    );
  }
  if (!ctx.twoFactorEnabled) {
    return NextResponse.json(
      { error: 'MFA/2FA wajib aktif pada akun Super Admin.' },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const parsed = detectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Input tidak valid.' },
      { status: 400 },
    );
  }

  const ssrf = validateAiBaseUrl(parsed.data.baseUrl);
  if (!ssrf.safe || !ssrf.normalizedUrl) {
    return NextResponse.json(
      { error: ssrf.reason ?? 'Base URL ditolak proteksi SSRF.' },
      { status: 400 },
    );
  }

  try {
    const result = await detectProviderModels({
      profileId: parsed.data.profileId,
      baseUrl: ssrf.normalizedUrl,
      apiKey: parsed.data.apiKey,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal mengambil daftar model.' },
      { status: 502 },
    );
  }
}
