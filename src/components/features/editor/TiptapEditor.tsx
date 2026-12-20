'use client';

import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookMarked,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Languages,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
} from 'lucide-react';
import { ArabicRtlBlock } from './arabic-rtl-extension';
import { CalloutBox } from './callout-extension';

export interface TiptapEditorValue {
  html: string;
  json: Record<string, unknown>;
}

interface TiptapEditorProps {
  initialHtml: string;
  placeholder?: string;
  onChange: (value: TiptapEditorValue) => void;
}

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={Boolean(active)}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-medium transition ${
        active
          ? 'bg-emerald-900 text-parchment-50 shadow-xs'
          : 'text-ink-700 hover:bg-parchment-200'
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function TiptapEditor({
  initialHtml,
  placeholder = 'Mulai menulis kajian, artikel, atau kutipan manuskrip…',
  onChange,
}: TiptapEditorProps) {
  const [linkModal, setLinkModal] = useState(false);
  const [imageModal, setImageModal] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [altInput, setAltInput] = useState('');

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
        },
      }),
      Image.configure({
        HTMLAttributes: { loading: 'lazy', class: 'rounded-xl border border-parchment-300' },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      TableKit.configure({
        table: { resizable: false },
      }),
      Placeholder.configure({ placeholder }),
      CharacterCount,
      ArabicRtlBlock,
      CalloutBox,
    ],
    content: initialHtml || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'cms-prose min-h-[360px] px-5 py-4 text-[15.5px] leading-[1.85] text-ink-900 focus:outline-none',
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange({
        html: instance.getHTML(),
        json: instance.getJSON() as Record<string, unknown>,
      });
    },
  });

  if (!editor) {
    return (
      <div className="min-h-[420px] animate-pulse rounded-xl border border-parchment-300 bg-parchment-50 p-5 text-xs text-ink-500">
        Memuat editor Tiptap…
      </div>
    );
  }

  const wordCount = editor.storage.characterCount?.words() ?? 0;
  const charCount = editor.storage.characterCount?.characters() ?? 0;

  function applyLink(): void {
    if (!editor) return;
    const trimmed = urlInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else if (trimmed.startsWith('https://') || trimmed.startsWith('/') || trimmed.startsWith('mailto:')) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    }
    setUrlInput('');
    setLinkModal(false);
  }

  function applyImage(): void {
    if (!editor) return;
    const trimmed = urlInput.trim();
    if (trimmed.startsWith('https://') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
      editor.chain().focus().setImage({ src: trimmed, alt: altInput.trim() }).run();
    }
    setUrlInput('');
    setAltInput('');
    setImageModal(false);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-parchment-300 bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-parchment-200 bg-parchment-50 px-2.5 py-2">
        <ToolbarButton
          label="Heading 2"
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 3"
          active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Tebal"
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Miring"
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Garis bawah"
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Coret"
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Rata kiri"
          active={editor.isActive({ textAlign: 'left' })}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Rata tengah"
          active={editor.isActive({ textAlign: 'center' })}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Rata kanan"
          active={editor.isActive({ textAlign: 'right' })}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Rata kiri-kanan"
          active={editor.isActive({ textAlign: 'justify' })}
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
        >
          <AlignJustify className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Daftar berpoin"
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Daftar bernomor"
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Kutipan"
          active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Blok Arab RTL"
          active={editor.isActive('arabicBlock')}
          onClick={() => editor.chain().focus().toggleArabicBlock().run()}
        >
          <Languages className="mr-1 h-3.5 w-3.5" />
          <span>Arab RTL</span>
        </ToolbarButton>
        <ToolbarButton
          label="Kotak Tahqiq"
          active={editor.isActive('calloutBox')}
          onClick={() => editor.chain().focus().toggleCalloutBox('tahqiq').run()}
        >
          <BookMarked className="mr-1 h-3.5 w-3.5" />
          <span>Tahqiq</span>
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Sisipkan Tautan"
          active={editor.isActive('link')}
          onClick={() => {
            setUrlInput((editor.getAttributes('link').href as string | undefined) ?? '');
            setLinkModal(true);
            setImageModal(false);
          }}
        >
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Sisipkan Gambar"
          onClick={() => {
            setUrlInput('');
            setAltInput('');
            setImageModal(true);
            setLinkModal(false);
          }}
        >
          <ImagePlus className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Sisipkan Tabel 3x3"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        >
          <Table2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Bersihkan format"
          onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
        >
          <RemoveFormatting className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-parchment-300" />

        <ToolbarButton
          label="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>
      </div>

      {/* Inline URL/Image bar */}
      {linkModal ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-parchment-200 bg-emerald-50 px-3 py-2 text-xs">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://... atau /path"
            className="h-8 flex-1 rounded-md border border-parchment-300 bg-white px-2.5 outline-none focus:border-emerald-700"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded-md bg-emerald-900 px-3 font-semibold text-parchment-50"
          >
            Terapkan Link
          </button>
          <button
            type="button"
            onClick={() => setLinkModal(false)}
            className="h-8 rounded-md border border-parchment-300 bg-white px-3 text-ink-700"
          >
            Batal
          </button>
        </div>
      ) : null}

      {imageModal ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-parchment-200 bg-emerald-50 px-3 py-2 text-xs">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="URL gambar (https://... atau /images/...)"
            className="h-8 flex-1 rounded-md border border-parchment-300 bg-white px-2.5 outline-none focus:border-emerald-700"
          />
          <input
            type="text"
            value={altInput}
            onChange={(e) => setAltInput(e.target.value)}
            placeholder="Teks alt (deskripsi SEO)"
            className="h-8 w-52 rounded-md border border-parchment-300 bg-white px-2.5 outline-none focus:border-emerald-700"
          />
          <button
            type="button"
            onClick={applyImage}
            className="h-8 rounded-md bg-emerald-900 px-3 font-semibold text-parchment-50"
          >
            Sisipkan
          </button>
          <button
            type="button"
            onClick={() => setImageModal(false)}
            className="h-8 rounded-md border border-parchment-300 bg-white px-3 text-ink-700"
          >
            Batal
          </button>
        </div>
      ) : null}

      {/* Editable Surface */}
      <EditorContent editor={editor} />

      {/* Footer Status */}
      <div className="flex items-center justify-between border-t border-parchment-200 bg-parchment-50 px-4 py-1.5 text-[11px] text-ink-500">
        <span>Dual Format: Tiptap JSON + HTML tersanitasi server</span>
        <span className="font-medium text-ink-700">
          {wordCount} kata · {charCount} karakter
        </span>
      </div>
    </div>
  );
}
