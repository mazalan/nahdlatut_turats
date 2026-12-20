import { mergeAttributes, Node } from '@tiptap/core';

export type ArabicBlockVariant = 'kitab' | 'ayat' | 'syair';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    arabicBlock: {
      toggleArabicBlock: (attrs?: { variant?: ArabicBlockVariant; source?: string }) => ReturnType;
      insertArabicBlock: (attrs?: { variant?: ArabicBlockVariant; source?: string }) => ReturnType;
    };
  }
}

export const ArabicRtlBlock = Node.create({
  name: 'arabicBlock',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: 'kitab' as ArabicBlockVariant,
        parseHTML: (el: HTMLElement) => {
          const v = el.getAttribute('data-arabic-variant');
          return v === 'ayat' || v === 'syair' || v === 'kitab' ? v : 'kitab';
        },
        renderHTML: (attrs: { variant?: string }) => ({
          'data-arabic-variant': attrs.variant ?? 'kitab',
        }),
      },
      source: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-arabic-source') ?? '',
        renderHTML: (attrs: { source?: string }) =>
          attrs.source ? { 'data-arabic-source': attrs.source } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-arabic-block="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-arabic-block': 'true',
        lang: 'ar',
        dir: 'rtl',
        class: 'cms-arabic-block',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleArabicBlock:
        (attrs) =>
        ({ commands }) =>
          commands.toggleWrap(this.name, attrs),
      insertArabicBlock:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { variant: attrs?.variant ?? 'kitab', source: attrs?.source ?? '' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'اكتب النص العربي أو المخطوطة هنا…' }],
              },
            ],
          }),
    };
  },
});
