'use client';

import { motion } from 'motion/react';
import { usePathname } from 'next/navigation';

/**
 * Lightweight GPU-accelerated route transition.
 * Avoids `transform` on `/admin/*` and `/kitab/[slug]` so sticky sidebars
 * and fixed full-viewport readers never get a broken containing block.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStickyHeavy =
    pathname.startsWith('/admin') || /^\/kitab\/.+/.test(pathname);

  if (isStickyHeavy) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
