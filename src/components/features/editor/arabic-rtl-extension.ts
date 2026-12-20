import { mergeAttributes, Node } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    arabicBlock: {
      toggleArabicBlock: () => ReturnType;
    };
  }
}

export const ArabicRtlBlock = Node.create({
  name: 'arabicBlock',
  group: 'block',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [
      {
        tag: 'div[data-arabic-block="true"]',
      },
    ];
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
        () =>
        ({ commands }) => {
          return commands.toggleWrap(this.name);
        },
    };
  },
});
