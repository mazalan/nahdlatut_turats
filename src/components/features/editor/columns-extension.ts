import { mergeAttributes, Node } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    columnsBlock: {
      insertColumns: (cols: 2 | 3) => ReturnType;
    };
  }
}

export const ColumnItem = Node.create({
  name: 'columnItem',
  content: 'block+',
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-column="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-column': 'true',
        class: 'cms-column-item',
      }),
      0,
    ];
  },
});

export const ColumnsBlock = Node.create({
  name: 'columnsBlock',
  group: 'block',
  content: 'columnItem{2,3}',
  defining: true,

  addAttributes() {
    return {
      cols: {
        default: 2,
        parseHTML: (el: HTMLElement) => (Number(el.getAttribute('data-columns')) === 3 ? 3 : 2),
        renderHTML: (attrs: { cols?: number }) => ({
          'data-columns': String(attrs.cols === 3 ? 3 : 2),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-columns]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const cols = HTMLAttributes['data-columns'] === '3' ? '3' : '2';
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        class: `cms-columns cms-columns-${cols}`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertColumns:
        (cols: 2 | 3) =>
        ({ commands }) => {
          const items = Array.from({ length: cols }, (_, i) => ({
            type: 'columnItem',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: `Kolom ${i + 1} — tulis konten di sini…` }],
              },
            ],
          }));
          return commands.insertContent({
            type: this.name,
            attrs: { cols },
            content: items,
          });
        },
    };
  },
});
