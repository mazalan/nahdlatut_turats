import '@puckeditor/core/no-external.css';

/**
 * Statically imports Puck's stylesheet at the route layout level so Next.js 16
 * Turbopack/Webpack never tries to fetch a CSS chunk inside a dynamic client loader
 * (which causes ChunkLoadError with URL-encoded `@puckeditor` paths).
 * Uses `no-external.css` to avoid an external CDN font fetch (`cdn.puck.run`).
 */
export default function AdminPagesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
