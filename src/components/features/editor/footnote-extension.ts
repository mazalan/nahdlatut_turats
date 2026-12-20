import { mergeAttributes, Node } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    footnoteBox: {
      insertFootnoteBox: () => ReturnType;
    };
  }
}

export const FootnoteBox = Node.create({
  name: 'footnoteBox',
  group: 'block',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'aside[data-footnote="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'aside',
      mergeAttributes(HTMLAttributes, {
        'data-footnote': 'true',
        class: 'cms-footnote-box',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertFootnoteBox:
        () =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: '[1] Catatan kaki / referensi kitab: Nama Pengarang, Judul Kitab (Kota: Penerbit, Tahun), jilid 1, hlm. 45.',
                  },
                ],
              },
            ],
          }),
    };
  },
});
