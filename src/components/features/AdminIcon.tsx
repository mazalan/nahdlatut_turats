import {
  BookOpen,
  CalendarDays,
  Circle,
  FileText,
  FolderLock,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListTree,
  Package,
  ScanText,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Readonly<Record<string, LucideIcon>> = {
  'layout-dashboard': LayoutDashboard,
  'shield-check': ShieldCheck,
  'file-text': FileText,
  'folder-lock': FolderLock,
  layers: Layers,
  image: ImageIcon,
  'book-open': BookOpen,
  users: Users,
  'scroll-text': ScrollText,
  'shopping-bag': ShoppingBag,
  'key-round': KeyRound,
  'list-tree': ListTree,
  'scan-text': ScanText,
  settings: Settings,
  sparkles: Sparkles,
  tag: Tag,
  'calendar-days': CalendarDays,
  'user-plus': UserPlus,
  package: Package,
  circle: Circle,
};

export function AdminIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? Circle;
  return <Icon className={className} />;
}
