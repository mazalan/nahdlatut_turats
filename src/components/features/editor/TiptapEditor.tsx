'use client';

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import DragHandle from '@tiptap/extension-drag-handle-react';
import { BubbleMenu } from '@tiptap/react/menus';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';
import { Color } from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Youtube from '@tiptap/extension-youtube';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookMarked,
  BookOpen,
  CheckSquare,
  ChevronDown,
  Code2,
  Columns2,
  Columns3,
  FileText,
  GripVertical,
  Highlighter,
  ImagePlus,
  Italic,
  Languages,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Plus,
  Quote,
  Redo2,
  RemoveFormatting,
  Search,
  Sparkles,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table2,
  Underline,
  Undo2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EmbedEntitySearchResult } from '@/app/api/admin/embed-search/route';
import {
  ImageCropUploaderModal,
  type SelectedMediaOutput,
} from '@/components/features/media/ImageCropUploaderModal';
import { ArabicRtlBlock } from './arabic-rtl-extension';
import { CalloutBox } from './callout-extension';
import { ColumnItem, ColumnsBlock } from './columns-extension';
import { TuratsEmbedCard } from './embed-entity-extension';
import { FootnoteBox } from './footnote-extension';
import { OrnamentDivider } from './ornament-divider-extension';

export interface TiptapEditorValue {
  html: string;
  json: Record<string, unknown>;
}

export interface EditorOutlineItem {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  pos: number;
}

export type BlockInsertId =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'paragraph'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'blockquote'
  | 'codeBlock'
  | 'arabicBlock'
  | 'calloutTahqiq'
  | 'calloutInfo'
  | 'calloutWarning'
  | 'calloutSummary'
  | 'image'
  | 'columns2'
  | 'columns3'
  | 'table'
  | 'youtube'
  | 'footnote'
  | 'ornamentDivider'
  | 'embedKitab'
  | 'embedUlama';

export interface TiptapStudioHandle {
  insertBlock: (id: BlockInsertId) => void;
  focusHeadingAt: (pos: number) => void;
  setContentHtml: (html: string) => void;
}

interface TiptapEditorProps {
  initialHtml: string;
  placeholder?: string;
  onChange: (value: TiptapEditorValue) => void;
  onOutlineChange?: (items: EditorOutlineItem[]) => void;
  studioRef?: React.Ref<TiptapStudioHandle>;
}

interface SlashCommandItem {
  id: BlockInsertId;
  label: string;
  description: string;
  category: 'Tipografi' | 'Tata Letak & Media' | 'Blok Turats';
  keywords: string[];
}

const SLASH_COMMANDS: readonly SlashCommandItem[] = [
  {
    id: 'h1',
    label: 'Heading 1 (Judul Besar)',
    description: 'Tajuk utama bagian besar',
    category: 'Tipografi',
    keywords: ['h1', 'judul', 'heading'],
  },
  {
    id: 'h2',
    label: 'Heading 2 (Subbab Utama)',
    description: 'Otomatis masuk Daftar Isi',
    category: 'Tipografi',
    keywords: ['h2', 'bab', 'heading', 'toc'],
  },
  {
    id: 'h3',
    label: 'Heading 3 (Anak Subbab)',
    description: 'Sub-bagian di dalam Daftar Isi',
    category: 'Tipografi',
    keywords: ['h3', 'subbab', 'heading'],
  },
  {
    id: 'h4',
    label: 'Heading 4',
    description: 'Judul bagian ringkas',
    category: 'Tipografi',
    keywords: ['h4', 'heading'],
  },
  {
    id: 'h5',
    label: 'Heading 5',
    description: 'Sub-label kecil',
    category: 'Tipografi',
    keywords: ['h5', 'heading'],
  },
  {
    id: 'h6',
    label: 'Heading 6',
    description: 'Keterangan tajuk mikro',
    category: 'Tipografi',
    keywords: ['h6', 'heading'],
  },
  {
    id: 'blockquote',
    label: 'Kutipan Editorial',
    description: 'Paragraf kutipan berbingkai',
    category: 'Tipografi',
    keywords: ['quote', 'kutipan'],
  },
  {
    id: 'bulletList',
    label: 'Daftar Poin',
    description: 'Bullet list rapi',
    category: 'Tipografi',
    keywords: ['list', 'poin', 'bullet'],
  },
  {
    id: 'orderedList',
    label: 'Daftar Bernomor',
    description: 'Urutan langkah atau dalil 1, 2, 3',
    category: 'Tipografi',
    keywords: ['number', 'nomor', 'ordered'],
  },
  {
    id: 'taskList',
    label: 'Daftar Centang (Checklist)',
    description: 'Daftar tugas atau poin verifikasi',
    category: 'Tipografi',
    keywords: ['check', 'task', 'todo', 'centang'],
  },
  {
    id: 'codeBlock',
    label: 'Blok Kode / Transliterasi',
    description: 'Monospace untuk kode atau format teknis',
    category: 'Tipografi',
    keywords: ['code', 'kode'],
  },
  {
    id: 'image',
    label: 'Gambar Cerdas (Upload & Crop WebP)',
    description: 'Unggah, potong rasio, atau pilih dari Pustaka Media',
    category: 'Tata Letak & Media',
    keywords: ['image', 'gambar', 'foto', 'media'],
  },
  {
    id: 'columns2',
    label: 'Tata Letak 2 Kolom',
    description: 'Bandingkan dua teks atau gambar berdampingan',
    category: 'Tata Letak & Media',
    keywords: ['column', 'kolom', 'grid', '2'],
  },
  {
    id: 'columns3',
    label: 'Tata Letak 3 Kolom',
    description: 'Tiga kolom editorial responsif',
    category: 'Tata Letak & Media',
    keywords: ['column', 'kolom', 'grid', '3'],
  },
  {
    id: 'table',
    label: 'Tabel Data (3×3)',
    description: 'Tabel perbandingan manuskrip atau biografi',
    category: 'Tata Letak & Media',
    keywords: ['table', 'tabel'],
  },
  {
    id: 'youtube',
    label: 'Embed Video YouTube',
    description: 'Sematkan video kajian (privacy-enhanced)',
    category: 'Tata Letak & Media',
    keywords: ['youtube', 'video', 'embed'],
  },
  {
    id: 'arabicBlock',
    label: 'Blok Kutipan Arab / Pegon (RTL)',
    description: 'Tipografi Amiri kanan-ke-kiri untuk matan & ayat',
    category: 'Blok Turats',
    keywords: ['arab', 'arabic', 'rtl', 'pegon', 'matan', 'ayat'],
  },
  {
    id: 'calloutTahqiq',
    label: 'Kotak Tahqiq & Pentashihan',
    description: 'Sorotan khusus verifikasi redaksi/pentashih',
    category: 'Blok Turats',
    keywords: ['callout', 'tahqiq', 'catatan', 'box'],
  },
  {
    id: 'calloutInfo',
    label: 'Kotak Informasi',
    description: 'Catatan konteks tambahan berwarna hijau zamrud',
    category: 'Blok Turats',
    keywords: ['callout', 'info', 'catatan'],
  },
  {
    id: 'calloutWarning',
    label: 'Kotak Peringatan / Koreksi',
    description: 'Peringatan varian naskah atau kesalahan umum',
    category: 'Blok Turats',
    keywords: ['callout', 'warning', 'peringatan'],
  },
  {
    id: 'calloutSummary',
    label: 'Kotak Ringkasan / Khulasah',
    description: 'Intisari kajian di awal atau akhir artikel',
    category: 'Blok Turats',
    keywords: ['callout', 'summary', 'ringkasan', 'khulasah'],
  },
  {
    id: 'embedKitab',
    label: 'Kartu Rujukan Kitab Maktabah',
    description: 'Cari 7.939+ kitab dan sisipkan kartu klik langsung',
    category: 'Blok Turats',
    keywords: ['kitab', 'maktabah', 'buku', 'embed'],
  },
  {
    id: 'embedUlama',
    label: 'Kartu Profil Ulama Nusantara',
    description: 'Sisipkan kartu biografi dari Direktori Ulama',
    category: 'Blok Turats',
    keywords: ['ulama', 'tokoh', 'biografi', 'embed'],
  },
  {
    id: 'footnote',
    label: 'Catatan Kaki Ilmiah (Footnote)',
    description: 'Blok referensi & takhrij di bawah bagian',
    category: 'Blok Turats',
    keywords: ['footnote', 'catatan kaki', 'referensi', 'sumber'],
  },
  {
    id: 'ornamentDivider',
    label: 'Pembatas Ornamen Zukhruf (۞)',
    description: 'Pemisah antar-bagian khas kitab klasik',
    category: 'Blok Turats',
    keywords: ['divider', 'zukhruf', 'ornamen', 'garis'],
  },
];

const TEXT_COLORS = [
  { label: 'Default', value: '' },
  { label: 'Emerald', value: '#0F4C3A' },
  { label: 'Emas Tua', value: '#9A6B19' },
  { label: 'Merah Marun', value: '#991B1B' },
  { label: 'Biru Nilam', value: '#1E3A8A' },
  { label: 'Abu Lembut', value: '#52525B' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Hapus', value: '' },
  { label: 'Krem Emas', value: '#FEF3C7' },
  { label: 'Hijau Muda', value: '#D1FAE5' },
  { label: 'Biru Langit', value: '#DBEAFE' },
  { label: 'Mawar Lembut', value: '#FFE4E6' },
];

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
      className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-medium transition ${
        active
          ? 'bg-brand text-brand-fg shadow-xs'
          : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

function extractOutlineFromEditor(editor: Editor): EditorOutlineItem[] {
  const items: EditorOutlineItem[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      const level = Number(node.attrs.level ?? 2);
      const safeLevel = (level >= 1 && level <= 6 ? level : 2) as 1 | 2 | 3 | 4 | 5 | 6;
      const text = node.textContent.trim();
      if (text) {
        items.push({ level: safeLevel, text, pos });
      }
    }
  });
  return items;
}

export function TiptapEditor({
  initialHtml,
  placeholder = 'Mulai menulis, atau ketik "/" untuk memilih blok (Heading 1–6, Arab RTL, Kolom, Gambar, Kitab, Ulama)…',
  onChange,
  onOutlineChange,
  studioRef,
}: TiptapEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [headingDropdown, setHeadingDropdown] = useState(false);
  const [insertDropdown, setInsertDropdown] = useState(false);
  const [moreDropdown, setMoreDropdown] = useState(false);
  const closeMenus = (): void => {
    setHeadingDropdown(false);
    setInsertDropdown(false);
    setMoreDropdown(false);
  };

  // Modals
  const [linkModal, setLinkModal] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [youtubeModal, setYoutubeModal] = useState(false);
  const [youtubeInput, setYoutubeInput] = useState('');

  // Turats Embed modal (Kitab / Ulama)
  const [embedModalType, setEmbedModalType] = useState<'kitab' | 'ulama' | null>(null);
  const [embedQuery, setEmbedQuery] = useState('');
  const [embedResults, setEmbedResults] = useState<EmbedEntitySearchResult[]>([]);
  const [embedLoading, setEmbedLoading] = useState(false);

  // Slash Command Menu state
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashSelectedIdx, setSlashSelectedIdx] = useState(0);
  const [slashRange, setSlashRange] = useState<{ from: number; to: number } | null>(null);
  const [slashPos, setSlashPos] = useState<{ top: number; left: number }>({ top: 60, left: 24 });

  const filteredSlashItems = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q)),
    );
  }, [slashQuery]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        link: {
          openOnClick: false,
          HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
        },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TableKit.configure({ table: { resizable: false } }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      TaskList,
      TaskItem.configure({ nested: true }),
      Youtube.configure({
        nocookie: true,
        controls: true,
        HTMLAttributes: { class: 'cms-youtube-iframe' },
      }),
      Placeholder.configure({ placeholder }),
      CharacterCount,
      ArabicRtlBlock,
      CalloutBox,
      ColumnItem,
      ColumnsBlock,
      TuratsEmbedCard,
      FootnoteBox,
      OrnamentDivider,
    ],
    content: initialHtml || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'cms-prose min-h-[460px] px-8 py-6 text-fg outline-none focus:outline-none sm:px-12',
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange({
        html: ed.getHTML(),
        json: ed.getJSON() as Record<string, unknown>,
      });
      onOutlineChange?.(extractOutlineFromEditor(ed));

      // Detect slash command trigger at caret
      const { from, empty } = ed.state.selection;
      if (!empty) {
        setSlashOpen(false);
        return;
      }
      const $from = ed.state.selection.$from;
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
      const match = /(?:^|\s)\/([a-z0-9-]*)$/i.exec(textBefore);
      if (match) {
        const query = match[1] ?? '';
        const slashLen = query.length + 1;
        setSlashQuery(query);
        setSlashSelectedIdx(0);
        setSlashRange({ from: from - slashLen, to: from });
        try {
          const coords = ed.view.coordsAtPos(from);
          const box = containerRef.current?.getBoundingClientRect();
          if (box) {
            setSlashPos({
              top: Math.max(48, coords.bottom - box.top + 8),
              left: Math.min(Math.max(16, coords.left - box.left), Math.max(16, box.width - 330)),
            });
          }
        } catch {
          // Ignore coordinate calculation edge cases
        }
        setSlashOpen(true);
      } else {
        setSlashOpen(false);
      }
    },
  });

  useEffect(() => {
    if (editor && onOutlineChange) {
      onOutlineChange(extractOutlineFromEditor(editor));
    }
  }, [editor, onOutlineChange]);

  const executeBlockInsert = useCallback(
    (id: BlockInsertId, deleteRange?: { from: number; to: number } | null) => {
      if (!editor) return;
      const chain = editor.chain().focus();
      if (deleteRange) {
        chain.deleteRange(deleteRange);
      }

      switch (id) {
        case 'h1':
          chain.setHeading({ level: 1 }).run();
          break;
        case 'h2':
          chain.setHeading({ level: 2 }).run();
          break;
        case 'h3':
          chain.setHeading({ level: 3 }).run();
          break;
        case 'h4':
          chain.setHeading({ level: 4 }).run();
          break;
        case 'h5':
          chain.setHeading({ level: 5 }).run();
          break;
        case 'h6':
          chain.setHeading({ level: 6 }).run();
          break;
        case 'paragraph':
          chain.setParagraph().run();
          break;
        case 'bulletList':
          chain.toggleBulletList().run();
          break;
        case 'orderedList':
          chain.toggleOrderedList().run();
          break;
        case 'taskList':
          chain.toggleTaskList().run();
          break;
        case 'blockquote':
          chain.toggleBlockquote().run();
          break;
        case 'codeBlock':
          chain.toggleCodeBlock().run();
          break;
        case 'arabicBlock':
          chain.insertArabicBlock().run();
          break;
        case 'calloutTahqiq':
          chain.insertCalloutBox('tahqiq').run();
          break;
        case 'calloutInfo':
          chain.insertCalloutBox('info').run();
          break;
        case 'calloutWarning':
          chain.insertCalloutBox('warning').run();
          break;
        case 'calloutSummary':
          chain.insertCalloutBox('summary').run();
          break;
        case 'columns2':
          chain.insertColumns(2).run();
          break;
        case 'columns3':
          chain.insertColumns(3).run();
          break;
        case 'table':
          chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
          break;
        case 'footnote':
          chain.insertFootnoteBox().run();
          break;
        case 'ornamentDivider':
          chain.insertOrnamentDivider().run();
          break;
        case 'image':
          chain.run();
          setImageModalOpen(true);
          break;
        case 'youtube':
          chain.run();
          setYoutubeModal(true);
          break;
        case 'embedKitab':
          chain.run();
          setEmbedModalType('kitab');
          setEmbedQuery('');
          break;
        case 'embedUlama':
          chain.run();
          setEmbedModalType('ulama');
          setEmbedQuery('');
          break;
      }

      setSlashOpen(false);
      setSlashRange(null);
    },
    [editor],
  );

  useImperativeHandle(
    studioRef,
    () => ({
      insertBlock: (id: BlockInsertId) => executeBlockInsert(id, null),
      focusHeadingAt: (pos: number) => {
        if (!editor) return;
        editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
      },
      setContentHtml: (html: string) => {
        if (!editor) return;
        editor.commands.setContent(html || '<p></p>');
      },
    }),
    [editor, executeBlockInsert],
  );

  // Keyboard navigation for Slash Menu
  useEffect(() => {
    if (!slashOpen) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashSelectedIdx((idx) => (idx + 1) % Math.max(1, filteredSlashItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashSelectedIdx(
          (idx) =>
            (idx - 1 + Math.max(1, filteredSlashItems.length)) %
            Math.max(1, filteredSlashItems.length),
        );
      } else if (e.key === 'Enter') {
        const picked = filteredSlashItems[slashSelectedIdx];
        if (picked) {
          e.preventDefault();
          executeBlockInsert(picked.id, slashRange);
        }
      } else if (e.key === 'Escape') {
        setSlashOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [slashOpen, filteredSlashItems, slashSelectedIdx, slashRange, executeBlockInsert]);

  // Fetch Turats Embed search results
  useEffect(() => {
    if (!embedModalType) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) setEmbedLoading(true);
      void fetch(
        `/api/admin/embed-search?type=${embedModalType}&q=${encodeURIComponent(embedQuery)}`,
      )
        .then((r) => r.json())
        .then((data: { ok?: boolean; items?: EmbedEntitySearchResult[] }) => {
          if (active && data.ok && Array.isArray(data.items)) {
            setEmbedResults(data.items);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setEmbedLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [embedModalType, embedQuery]);

  function applyLink(): void {
    if (!editor) return;
    const trimmed = linkUrlInput.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('mailto:')
    ) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    } else {
      toast.error('URL tautan harus diawali https://, http://, /, atau mailto:');
      return;
    }
    setLinkUrlInput('');
    setLinkModal(false);
  }

  function handleInsertImage(media: SelectedMediaOutput): void {
    if (!editor) return;
    editor.chain().focus().setImage({ src: media.url, alt: media.altText }).run();
    if (media.caption) {
      editor
        .chain()
        .focus()
        .insertContent(`<p><em>${media.caption.replace(/</g, '&lt;')}</em></p>`)
        .run();
    }
  }

  function handleInsertYoutube(): void {
    if (!editor) return;
    const url = youtubeInput.trim();
    if (!url.includes('youtube.com') && !url.includes('youtu.be')) {
      toast.error('Masukkan tautan YouTube yang valid (youtube.com atau youtu.be).');
      return;
    }
    editor.commands.setYoutubeVideo({ src: url, width: 640, height: 360 });
    setYoutubeInput('');
    setYoutubeModal(false);
  }

  const activeHeadingLabel = useMemo(() => {
    if (!editor) return 'Paragraf';
    for (const lv of [1, 2, 3, 4, 5, 6] as const) {
      if (editor.isActive('heading', { level: lv })) return `Heading ${lv}`;
    }
    return 'Paragraf';
  }, [editor, editor?.state.selection]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = editor?.storage.characterCount?.words() ?? 0;
  const chars = editor?.storage.characterCount?.characters() ?? 0;
  const estMinutes = Math.max(1, Math.round(words / 200));

  return (
    <div
      ref={containerRef}
      className="relative overflow-visible rounded-2xl border border-line bg-surface shadow-xs"
    >
      {/* Calm Single-Row Editorial Toolbar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 rounded-t-2xl border-b border-line bg-surface-soft/95 px-2.5 py-1.5 backdrop-blur-sm">
        {/* Heading H1-H6 Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !headingDropdown;
              closeMenus();
              setHeadingDropdown(next);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg hover:bg-surface-elevated"
          >
            <span>{activeHeadingLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-fg-muted" />
          </button>
          {headingDropdown ? (
            <div className="absolute top-10 left-0 z-30 w-48 rounded-xl border border-line bg-surface p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  executeBlockInsert('paragraph');
                  closeMenus();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-fg hover:bg-surface-soft"
              >
                <span>Paragraf Normal</span>
                <span className="text-[10px] text-fg-muted">P</span>
              </button>
              {([1, 2, 3, 4, 5, 6] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => {
                    executeBlockInsert(`h${lv}`);
                    closeMenus();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-surface-soft ${
                    editor?.isActive('heading', { level: lv })
                      ? 'bg-brand-soft font-semibold text-brand'
                      : 'text-fg'
                  }`}
                >
                  <span
                    className={`font-serif ${
                      lv === 1
                        ? 'text-base font-bold'
                        : lv === 2
                          ? 'text-sm font-bold'
                          : lv === 3
                            ? 'text-xs font-semibold'
                            : 'text-[11px] font-semibold'
                    }`}
                  >
                    Heading {lv}
                  </span>
                  <span className="font-mono text-[10px] text-fg-muted">H{lv}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <span className="mx-0.5 h-4 w-px bg-line" />

        {/* Core Inline Formatting */}
        <ToolbarButton
          label="Tebal (Ctrl+B)"
          active={editor?.isActive('bold')}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Miring (Ctrl+I)"
          active={editor?.isActive('italic')}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Garis Bawah"
          active={editor?.isActive('underline')}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          <Underline className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Tautan (Link)"
          active={editor?.isActive('link')}
          onClick={() => {
            setLinkUrlInput((editor?.getAttributes('link').href as string | undefined) ?? '');
            setLinkModal(true);
            closeMenus();
          }}
        >
          <Link2 className="h-3.5 w-3.5" />
        </ToolbarButton>

        <span className="mx-0.5 h-4 w-px bg-line" />

        <ToolbarButton
          label="Daftar Poin"
          active={editor?.isActive('bulletList')}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Daftar Bernomor"
          active={editor?.isActive('orderedList')}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Kutipan Editorial"
          active={editor?.isActive('blockquote')}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-3.5 w-3.5" />
        </ToolbarButton>

        <span className="mx-0.5 h-4 w-px bg-line" />

        {/* Direct Turats Essentials */}
        <ToolbarButton
          label="Upload / Crop / Pilih Gambar"
          onClick={() => {
            setImageModalOpen(true);
            closeMenus();
          }}
        >
          <ImagePlus className="mr-1 h-3.5 w-3.5" />
          <span className="hidden sm:inline">Gambar</span>
        </ToolbarButton>
        <ToolbarButton
          label="Sisipkan Blok Arab / Pegon RTL"
          active={editor?.isActive('arabicBlock')}
          onClick={() => executeBlockInsert('arabicBlock')}
        >
          <Languages className="mr-1 h-3.5 w-3.5" />
          <span className="hidden sm:inline">Arab</span>
        </ToolbarButton>

        {/* Grouped "+ Sisipkan ▾" Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !insertDropdown;
              closeMenus();
              setInsertDropdown(next);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg hover:bg-surface-elevated"
          >
            <Plus className="h-3.5 w-3.5 text-accent-gold" />
            <span>Sisipkan</span>
            <ChevronDown className="h-3 w-3 text-fg-muted" />
          </button>
          {insertDropdown ? (
            <div className="absolute top-10 left-0 z-30 w-60 rounded-2xl border border-line bg-surface p-2 shadow-2xl">
              <p className="px-2 pb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                Blok Turats &amp; Tata Letak
              </p>
              {(
                [
                  { id: 'calloutTahqiq', label: 'Kotak Tahqiq (Emas)', icon: BookMarked },
                  { id: 'calloutInfo', label: 'Kotak Info (Hijau)', icon: Sparkles },
                  { id: 'calloutWarning', label: 'Kotak Peringatan', icon: BookMarked },
                  { id: 'calloutSummary', label: 'Kotak Ringkasan', icon: FileText },
                  { id: 'embedKitab', label: 'Kartu Kitab Maktabah', icon: BookOpen },
                  { id: 'embedUlama', label: 'Kartu Ulama Nusantara', icon: Users },
                  { id: 'columns2', label: 'Tata Letak 2 Kolom', icon: Columns2 },
                  { id: 'columns3', label: 'Tata Letak 3 Kolom', icon: Columns3 },
                  { id: 'table', label: 'Tabel Data 3×3', icon: Table2 },
                  { id: 'youtube', label: 'Embed Video YouTube', icon: Video },
                  { id: 'taskList', label: 'Checklist / Tugas', icon: CheckSquare },
                  { id: 'codeBlock', label: 'Blok Kode / Transliterasi', icon: Code2 },
                  { id: 'footnote', label: 'Catatan Kaki Ilmiah', icon: FileText },
                  { id: 'ornamentDivider', label: 'Ornamen Zukhruf (۞)', icon: Minus },
                ] as { id: BlockInsertId; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      executeBlockInsert(item.id);
                      closeMenus();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-fg hover:bg-surface-soft"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-accent-gold" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Grouped "Lainnya ▾" Formatting Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !moreDropdown;
              closeMenus();
              setMoreDropdown(next);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2 text-xs font-semibold text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            title="Perataan, Warna, Stabilo, Sub/Superscript"
          >
            <Palette className="h-3.5 w-3.5" />
            <ChevronDown className="h-3 w-3 text-fg-muted" />
          </button>
          {moreDropdown ? (
            <div className="absolute top-10 right-0 z-30 w-60 space-y-2.5 rounded-2xl border border-line bg-surface p-3 shadow-2xl">
              <div>
                <p className="mb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                  Perataan Teks
                </p>
                <div className="flex gap-1">
                  <ToolbarButton
                    label="Rata Kiri"
                    active={editor?.isActive({ textAlign: 'left' })}
                    onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Rata Tengah"
                    active={editor?.isActive({ textAlign: 'center' })}
                    onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Rata Kanan"
                    active={editor?.isActive({ textAlign: 'right' })}
                    onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                  >
                    <AlignRight className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Rata Kanan-Kiri"
                    active={editor?.isActive({ textAlign: 'justify' })}
                    onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
                  >
                    <AlignJustify className="h-3.5 w-3.5" />
                  </ToolbarButton>
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                  Gaya Lanjutan
                </p>
                <div className="flex gap-1">
                  <ToolbarButton
                    label="Coret"
                    active={editor?.isActive('strike')}
                    onClick={() => editor?.chain().focus().toggleStrike().run()}
                  >
                    <Strikethrough className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Superscript"
                    active={editor?.isActive('superscript')}
                    onClick={() => editor?.chain().focus().toggleSuperscript().run()}
                  >
                    <SuperscriptIcon className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Subscript"
                    active={editor?.isActive('subscript')}
                    onClick={() => editor?.chain().focus().toggleSubscript().run()}
                  >
                    <SubscriptIcon className="h-3.5 w-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Bersihkan Format"
                    onClick={() => editor?.chain().focus().clearNodes().unsetAllMarks().run()}
                  >
                    <RemoveFormatting className="h-3.5 w-3.5" />
                  </ToolbarButton>
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                  Warna Teks
                </p>
                <div className="flex gap-1.5">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        if (c.value) editor?.chain().focus().setColor(c.value).run();
                        else editor?.chain().focus().unsetColor().run();
                        closeMenus();
                      }}
                      className="h-6 w-6 cursor-pointer rounded-full border border-line transition hover:scale-110"
                      style={{ backgroundColor: c.value || 'var(--fg)' }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                  Stabilo / Highlight
                </p>
                <div className="flex gap-1.5">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        if (c.value) editor?.chain().focus().toggleHighlight({ color: c.value }).run();
                        else editor?.chain().focus().unsetHighlight().run();
                        closeMenus();
                      }}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-line text-[9px] font-bold transition hover:scale-110"
                      style={{ backgroundColor: c.value || 'transparent' }}
                    >
                      {!c.value ? '×' : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Undo / Redo pinned right */}
        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarButton
            label="Undo"
            disabled={!editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            label="Redo"
            disabled={!editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>
      </div>

      {/* Inline Link Bar */}
      {linkModal ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-soft px-4 py-2.5 text-xs">
          <input
            type="url"
            value={linkUrlInput}
            onChange={(e) => setLinkUrlInput(e.target.value)}
            placeholder="https://... atau /kitab/kasyifatus-saja"
            className="h-8 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs text-fg outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 cursor-pointer rounded-lg bg-brand px-3 font-semibold text-brand-fg"
          >
            Terapkan
          </button>
          <button
            type="button"
            onClick={() => setLinkModal(false)}
            className="h-8 cursor-pointer rounded-lg border border-line bg-surface px-3 text-fg-secondary"
          >
            Batal
          </button>
        </div>
      ) : null}

      {/* Inline YouTube Bar */}
      {youtubeModal ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-soft px-4 py-2.5 text-xs">
          <Video className="h-4 w-4 text-accent-gold" />
          <input
            type="url"
            value={youtubeInput}
            onChange={(e) => setYoutubeInput(e.target.value)}
            placeholder="Tempel URL YouTube (mis. https://www.youtube.com/watch?v=...)"
            className="h-8 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs text-fg outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={handleInsertYoutube}
            className="h-8 cursor-pointer rounded-lg bg-brand px-3 font-semibold text-brand-fg"
          >
            Sematkan
          </button>
          <button
            type="button"
            onClick={() => setYoutubeModal(false)}
            className="h-8 cursor-pointer rounded-lg border border-line bg-surface px-3 text-fg-secondary"
          >
            Batal
          </button>
        </div>
      ) : null}

      {/* Floating Bubble Menu on Text Selection */}
      {editor ? (
        <BubbleMenu
          editor={editor}
          options={{ placement: 'top', offset: 8 }}
          className="flex items-center gap-0.5 rounded-xl border border-line-strong bg-surface px-1.5 py-1 shadow-xl"
        >
          <ToolbarButton
            label="Tebal"
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            label="Miring"
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            label="Garis Bawah"
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <Underline className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            label="Stabilo Emas"
            active={editor.isActive('highlight')}
            onClick={() => editor.chain().focus().toggleHighlight({ color: '#FEF3C7' }).run()}
          >
            <Highlighter className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            label="Tautan"
            active={editor.isActive('link')}
            onClick={() => {
              setLinkUrlInput((editor.getAttributes('link').href as string | undefined) ?? '');
              setLinkModal(true);
            }}
          >
            <Link2 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </BubbleMenu>
      ) : null}

      {/* Gutenberg / Notion Drag Handle */}
      {editor ? (
        <DragHandle editor={editor}>
          <div className="mr-1 hidden items-center gap-0.5 rounded-lg border border-line bg-surface/95 p-0.5 shadow-sm sm:flex">
            <button
              type="button"
              title="Sisipkan blok baru (/)"
              onClick={() => {
                editor.chain().focus().insertContent('/').run();
              }}
              className="flex h-6 w-5 cursor-pointer items-center justify-center rounded text-fg-muted hover:bg-surface-soft hover:text-brand"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span
              title="Tarik untuk memindahkan urutan blok"
              className="flex h-6 w-5 cursor-grab items-center justify-center rounded text-fg-muted hover:bg-surface-soft hover:text-fg active:cursor-grabbing"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
          </div>
        </DragHandle>
      ) : null}

      {/* Editor Canvas */}
      <EditorContent editor={editor} />

      {/* Slash Command Floating Palette */}
      {slashOpen ? (
        <div
          style={{ top: slashPos.top, left: slashPos.left }}
          className="absolute z-40 max-h-80 w-[310px] overflow-y-auto rounded-2xl border border-line-strong bg-surface p-2 shadow-2xl"
        >
          <div className="mb-1.5 flex items-center justify-between px-2 py-1 text-[10.5px] font-bold tracking-wider text-fg-muted uppercase">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-accent-gold" />
              Blok Cepat {slashQuery ? `· "${slashQuery}"` : ''}
            </span>
            <span>↑↓ · Enter</span>
          </div>
          {filteredSlashItems.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-fg-muted">
              Tidak ada blok yang cocok dengan “{slashQuery}”.
            </p>
          ) : (
            <div className="space-y-0.5">
              {filteredSlashItems.map((item, idx) => {
                const active = idx === slashSelectedIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSlashSelectedIdx(idx)}
                    onClick={() => executeBlockInsert(item.id, slashRange)}
                    className={`flex w-full cursor-pointer flex-col rounded-xl px-2.5 py-2 text-left transition ${
                      active ? 'bg-brand-soft text-brand' : 'text-fg hover:bg-surface-soft'
                    }`}
                  >
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span className="text-[10.5px] text-fg-muted">{item.description}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-line bg-surface-soft px-4 py-2 text-[11px] text-fg-muted">
        <span>
          Ketik <kbd className="rounded border border-line bg-surface px-1 font-mono text-[10px]">/</kbd>{' '}
          untuk palet blok · Tarik gagang <span className="font-semibold">⠿</span> untuk memindah blok
        </span>
        <span className="font-medium tabular-nums">
          {words} kata · {chars} karakter · ~{estMinutes} mnt baca
        </span>
      </div>

      {/* Smart Crop & Compression Image Modal */}
      <ImageCropUploaderModal
        open={imageModalOpen}
        onOpenChange={setImageModalOpen}
        title="Sisipkan Gambar ke Artikel"
        defaultPreset="editorial"
        showCaptionField
        onSelect={handleInsertImage}
      />

      {/* Embed Kitab / Ulama Modal */}
      {embedModalType ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setEmbedModalType(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {embedModalType === 'kitab' ? (
                  <BookOpen className="h-4.5 w-4.5 text-brand" />
                ) : (
                  <Users className="h-4.5 w-4.5 text-accent-gold" />
                )}
                <h3 className="font-serif text-lg font-semibold text-fg">
                  {embedModalType === 'kitab'
                    ? 'Sematkan Kartu Kitab Maktabah'
                    : 'Sematkan Kartu Ulama Nusantara'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEmbedModalType(null)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted" />
              <input
                type="search"
                autoFocus
                value={embedQuery}
                onChange={(e) => setEmbedQuery(e.target.value)}
                placeholder={
                  embedModalType === 'kitab'
                    ? 'Cari judul kitab Arab/Latin atau pengarang...'
                    : 'Cari nama ulama Nusantara atau bidang keilmuan...'
                }
                className="h-10 w-full rounded-xl border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg outline-none focus:border-brand"
              />
            </div>

            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {embedLoading ? (
                <p className="py-8 text-center text-xs text-fg-muted">Mencari di database lokal…</p>
              ) : embedResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-fg-muted">
                  Tidak ditemukan data yang cocok.
                </p>
              ) : (
                embedResults.map((item) => (
                  <button
                    key={`${item.entityType}-${item.slug}`}
                    type="button"
                    onClick={() => {
                      editor?.chain().focus().insertTuratsEmbed(item).run();
                      setEmbedModalType(null);
                    }}
                    className="flex w-full cursor-pointer flex-col rounded-xl border border-line bg-surface-soft p-3 text-left transition hover:border-brand hover:bg-brand-soft/40"
                  >
                    <span className="text-sm font-semibold text-fg">{item.title}</span>
                    {item.subtitle ? (
                      <span className="text-xs text-fg-secondary">{item.subtitle}</span>
                    ) : null}
                    <span className="mt-1 text-[10.5px] text-fg-muted">{item.meta}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
