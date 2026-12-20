/**
 * RouteTransition wrapper kept intentionally lightweight (no opacity/transform flicker).
 * Visual navigation feedback is handled globally by `<NavigationLoader />`.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
