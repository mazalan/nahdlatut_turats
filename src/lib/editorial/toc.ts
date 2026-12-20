export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugifyHeading(raw: string): string {
  const cleaned = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);

  return cleaned || 'bagian';
}

export function slugifyAuthorName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return slug || 'penulis';
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractAndInjectHeadings(html: string): {
  html: string;
  headings: TocHeading[];
} {
  const headings: TocHeading[] = [];
  const usedIds = new Map<string, number>();

  const nextHtml = html.replace(
    /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (fullMatch, levelStr: string, attrs: string, innerHtml: string) => {
      const plainText = decodeBasicEntities(innerHtml.replace(/<[^>]+>/g, ''));
      if (!plainText) return fullMatch;

      const level = Number(levelStr) === 3 ? 3 : 2;
      const existingIdMatch = /\bid=["']([^"']+)["']/i.exec(attrs);
      const baseId = existingIdMatch?.[1]?.trim() || slugifyHeading(plainText);

      const seenCount = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, seenCount + 1);
      const finalId = seenCount === 0 ? baseId : `${baseId}-${seenCount + 1}`;

      headings.push({ id: finalId, text: plainText, level });

      let updatedAttrs = attrs;
      if (existingIdMatch) {
        updatedAttrs = updatedAttrs.replace(/\bid=["'][^"']+["']/i, `id="${finalId}"`);
      } else {
        updatedAttrs = `${updatedAttrs} id="${finalId}"`;
      }

      if (/\bclass=["']([^"']*)["']/i.test(updatedAttrs)) {
        updatedAttrs = updatedAttrs.replace(
          /\bclass=["']([^"']*)["']/i,
          (_, cls: string) => `class="${cls} scroll-mt-24"`,
        );
      } else {
        updatedAttrs = `${updatedAttrs} class="scroll-mt-24"`;
      }

      return `<h${level}${updatedAttrs}>${innerHtml}</h${level}>`;
    },
  );

  return { html: nextHtml, headings };
}
