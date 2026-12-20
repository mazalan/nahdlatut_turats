import { mergeAttributes, Node } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    ornamentDivider: {
      insertOrnamentDivider: () => ReturnType;
    };
  }
}

export const OrnamentDivider = Node.create({
  name: 'ornamentDivider',
  group: 'block',
  atom: true,
  draggable: true,

  parseHTML() {
    return [{ tag: 'div[data-ornament-divider="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-ornament-divider': 'true',
        class: 'cms-ornament-divider',
      }),
      ['span', {}, '❖  ۞  ❖'],
    ];
  },

  addCommands() {
    return {
      insertOrnamentDivider:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name }),
    };
  },
});
