import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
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
  'label',
  'input',
  'a',
  'span',
  'div',
  'aside',
  'figure',
  'figcaption',
  'img',
  'iframe',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

const SAFE_TEXT_ALIGN = /^(left|right|center|justify)$/;
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|var\(--[a-z0-9-]+\))$/i;

function isSafeYoutubeEmbed(src: string): boolean {
  return (
    src.startsWith('https://www.youtube-nocookie.com/embed/') ||
    src.startsWith('https://www.youtube.com/embed/') ||
    src.startsWith('https://youtube-nocookie.com/embed/')
  );
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target', 'class'],
    span: ['lang', 'dir', 'class', 'style'],
    mark: ['data-color', 'style', 'class'],
    p: ['lang', 'dir', 'class', 'style'],
    h1: ['lang', 'dir', 'id', 'class', 'style'],
    h2: ['lang', 'dir', 'id', 'class', 'style'],
    h3: ['lang', 'dir', 'id', 'class', 'style'],
    h4: ['lang', 'dir', 'id', 'class', 'style'],
    h5: ['lang', 'dir', 'id', 'class', 'style'],
    h6: ['lang', 'dir', 'id', 'class', 'style'],
    blockquote: ['lang', 'dir', 'class'],
    ul: ['class', 'data-type'],
    ol: ['class', 'start'],
    li: ['class', 'data-type', 'data-checked'],
    input: ['type', 'checked', 'disabled'],
    div: [
      'lang',
      'dir',
      'class',
      'data-arabic-block',
      'data-arabic-source',
      'data-arabic-variant',
      'data-columns',
      'data-column',
      'data-turats-embed',
      'data-slug',
      'data-title',
      'data-subtitle',
      'data-meta',
      'data-href',
      'data-ornament-divider',
      'data-youtube-video',
      'data-gallery',
    ],
    aside: ['class', 'data-callout', 'data-callout-title', 'data-footnote'],
    figure: ['class', 'data-align'],
    figcaption: ['class'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading', 'class'],
    iframe: [
      'src',
      'width',
      'height',
      'title',
      'allow',
      'allowfullscreen',
      'frameborder',
      'loading',
      'class',
    ],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
  },
  allowedStyles: {
    '*': {
      'text-align': [SAFE_TEXT_ALIGN],
      color: [SAFE_COLOR],
      'background-color': [SAFE_COLOR],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
    iframe: ['https'],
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
    input: (tagName, attribs) => {
      if (attribs.type !== 'checkbox') {
        return { tagName: 'span', attribs: {} };
      }
      return {
        tagName,
        attribs: {
          type: 'checkbox',
          disabled: 'disabled',
          ...(attribs.checked !== undefined ? { checked: 'checked' } : {}),
        },
      };
    },
    iframe: (tagName, attribs): sanitizeHtml.Tag => {
      const src = attribs.src ?? '';
      if (!isSafeYoutubeEmbed(src)) {
        return { tagName: 'span', attribs: {} };
      }
      return {
        tagName,
        attribs: {
          src: src.replace('https://www.youtube.com/embed/', 'https://www.youtube-nocookie.com/embed/'),
          title: attribs.title || 'Video Kajian YouTube',
          allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
          allowfullscreen: 'true',
          loading: 'lazy',
          class: 'cms-youtube-iframe',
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
