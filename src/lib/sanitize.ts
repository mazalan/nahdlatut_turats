import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'h2',
  'h3',
  'h4',
  'strong',
  'em',
  'u',
  's',
  'mark',
  'sup',
  'sub',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'span',
  'div',
  'aside',
  'figure',
  'figcaption',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

const SAFE_TEXT_ALIGN = /^(left|right|center|justify)$/;

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    span: ['lang', 'dir', 'class'],
    p: ['lang', 'dir', 'class', 'style'],
    h2: ['lang', 'dir', 'id', 'style'],
    h3: ['lang', 'dir', 'id', 'style'],
    h4: ['lang', 'dir', 'id', 'style'],
    blockquote: ['lang', 'dir', 'class'],
    div: ['lang', 'dir', 'class', 'data-arabic-block'],
    aside: ['class', 'data-callout'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
  },
  allowedStyles: {
    '*': {
      'text-align': [SAFE_TEXT_ALIGN],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
  },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href ?? '';
      const isExternal = href.startsWith('http://') || href.startsWith('https://');
      return {
        tagName,
        attribs: {
          ...attribs,
          ...(isExternal ? { rel: 'noopener noreferrer nofollow', target: '_blank' } : {}),
        },
      };
    },
    img: (tagName, attribs) => {
      const src = attribs.src ?? '';
      const isSafeRelative = src.startsWith('/') && !src.startsWith('//');
      const isSafeRemote = src.startsWith('https://') || src.startsWith('http://');
      if (!isSafeRelative && !isSafeRemote) {
        return { tagName: 'span', attribs: {} };
      }
      return {
        tagName,
        attribs: {
          ...attribs,
          loading: 'lazy',
        },
      };
    },
    div: (tagName, attribs) => {
      if (attribs['data-arabic-block'] === 'true') {
        return {
          tagName,
          attribs: {
            ...attribs,
            lang: 'ar',
            dir: 'rtl',
          },
        };
      }
      return { tagName, attribs };
    },
  },
};

export function sanitizeRichText(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, SANITIZE_OPTIONS).trim();
}
