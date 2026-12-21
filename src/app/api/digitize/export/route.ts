import { NextResponse } from 'next/server';
import { getDigitizationProjectWithPages } from '@/lib/dal/digitization';
import { requireMenuPermission } from '@/lib/dal/rbac';
import {
  buildMarkdownEdition,
  buildPrintableHtmlEdition,
  buildTeiXmlEdition,
} from '@/lib/digitization/exporter';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireMenuPermission('digitize', 'view');
    const { searchParams } = new URL(request.url);
    const projectId = (searchParams.get('projectId') ?? '').trim();
    const format = (searchParams.get('format') ?? 'tei').trim().toLowerCase();

    if (!projectId) {
      return NextResponse.json({ error: 'projectId wajib diisi.' }, { status: 400 });
    }

    const data = await getDigitizationProjectWithPages(projectId);
    if (!data) {
      return NextResponse.json({ error: 'Proyek tidak ditemukan.' }, { status: 404 });
    }

    const safeSlug = data.project.titleLatin
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || data.project.id;

    if (format === 'md' || format === 'markdown') {
      const md = buildMarkdownEdition(data.project, data.pages);
      return new NextResponse(md, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="${safeSlug}-tahqiq.md"`,
        },
      });
    }

    if (format === 'html' || format === 'print') {
      const html = buildPrintableHtmlEdition(data.project, data.pages);
      return new NextResponse(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `inline; filename="${safeSlug}-tahqiq.html"`,
        },
      });
    }

    const xml = buildTeiXmlEdition(data.project, data.pages);
    return new NextResponse(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeSlug}-tei-p5.xml"`,
      },
    });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Gagal mengekspor edisi tahqiq.' }, { status: 500 });
  }
}
