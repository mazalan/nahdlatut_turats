import { mergeAttributes, Node } from '@tiptap/core';

export interface TuratsEmbedAttrs {
  entityType: 'kitab' | 'ulama';
  slug: string;
  title: string;
  subtitle: string;
  meta: string;
  href: string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    turatsEmbed: {
      insertTuratsEmbed: (attrs: TuratsEmbedAttrs) => ReturnType;
    };
  }
}

export const TuratsEmbedCard = Node.create({
  name: 'turatsEmbed',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      entityType: {
        default: 'kitab',
        parseHTML: (el: HTMLElement) =>
          el.getAttribute('data-turats-embed') === 'ulama' ? 'ulama' : 'kitab',
      },
      slug: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-slug') ?? '',
      },
      title: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-title') ?? '',
      },
      subtitle: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-subtitle') ?? '',
      },
      meta: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-meta') ?? '',
      },
      href: {
        default: '/',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-href') ?? '/',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-turats-embed]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const entityType = HTMLAttributes.entityType === 'ulama' ? 'ulama' : 'kitab';
    const badgeLabel = entityType === 'ulama' ? 'PROFIL ULAMA NUSANTARA' : 'RUJUKAN MAKTABAH KITAB';
    const ctaLabel = entityType === 'ulama' ? 'Lihat Biografi & Sanad →' : 'Baca Kitab Sekarang →';
    const href = typeof HTMLAttributes.href === 'string' ? HTMLAttributes.href : '/';
    const title = typeof HTMLAttributes.title === 'string' ? HTMLAttributes.title : '';
    const subtitle = typeof HTMLAttributes.subtitle === 'string' ? HTMLAttributes.subtitle : '';
    const meta = typeof HTMLAttributes.meta === 'string' ? HTMLAttributes.meta : '';

    return [
      'div',
      mergeAttributes({
        'data-turats-embed': entityType,
        'data-slug': String(HTMLAttributes.slug ?? ''),
        'data-title': title,
        'data-subtitle': subtitle,
        'data-meta': meta,
        'data-href': href,
        class: `cms-turats-embed cms-turats-embed-${entityType}`,
      }),
      [
        'a',
        { href, class: 'cms-turats-embed-link' },
        ['span', { class: 'cms-turats-embed-badge' }, badgeLabel],
        ['strong', { class: 'cms-turats-embed-title' }, title],
        ...(subtitle ? [['span', { class: 'cms-turats-embed-subtitle' }, subtitle]] : []),
        [
          'span',
          { class: 'cms-turats-embed-footer' },
          ['span', { class: 'cms-turats-embed-meta' }, meta],
          ['span', { class: 'cms-turats-embed-cta' }, ctaLabel],
        ],
      ],
    ];
  },

  addCommands() {
    return {
      insertTuratsEmbed:
        (attrs: TuratsEmbedAttrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs,
          }),
    };
  },
});
