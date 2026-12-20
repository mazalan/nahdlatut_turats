import { mergeAttributes, Node } from '@tiptap/core';

export type CalloutVariant = 'tahqiq' | 'info' | 'warning' | 'summary' | 'note' | 'quote';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    calloutBox: {
      setCalloutBox: (variant?: CalloutVariant) => ReturnType;
      toggleCalloutBox: (variant?: CalloutVariant) => ReturnType;
      insertCalloutBox: (variant?: CalloutVariant) => ReturnType;
    };
  }
}

export const CalloutBox = Node.create({
  name: 'calloutBox',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: 'tahqiq' as CalloutVariant,
        parseHTML: (element: HTMLElement) => {
          const val = element.getAttribute('data-callout');
          if (
            val === 'tahqiq' ||
            val === 'info' ||
            val === 'warning' ||
            val === 'summary' ||
            val === 'note' ||
            val === 'quote'
          ) {
            return val;
          }
          return 'tahqiq';
        },
        renderHTML: (attributes: { variant?: string }) => ({
          'data-callout': attributes.variant ?? 'tahqiq',
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'aside[data-callout]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'aside',
      mergeAttributes(HTMLAttributes, {
        class: 'cms-callout-box',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setCalloutBox:
        (variant: CalloutVariant = 'tahqiq') =>
        ({ commands }) =>
          commands.wrapIn(this.name, { variant }),
      toggleCalloutBox:
        (variant: CalloutVariant = 'tahqiq') =>
        ({ commands }) =>
          commands.toggleWrap(this.name, { variant }),
      insertCalloutBox:
        (variant: CalloutVariant = 'tahqiq') =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { variant },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Tulis catatan pentashihan atau sorotan penting di sini…' }],
              },
            ],
          }),
    };
  },
});
