import { RouteTransition } from '@/components/layout/RouteTransition';

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  return <RouteTransition>{children}</RouteTransition>;
}
