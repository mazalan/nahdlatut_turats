'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Premium top progress loader + delayed subtle status pill for Next.js App Router
 * page navigations. Replaces heavy per-page slide/fade transitions with a crisp,
 * zero-flicker loading indicator inspired by Linear and Vercel.
 */
export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showPill, setShowPill] = useState(false);

  const activeRef = useRef(false);
  const trickleRef = useRef<number | null>(null);
  const pillTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleRef.current !== null) {
      window.clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (pillTimerRef.current !== null) {
      window.clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const done = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setProgress(100);
    setShowPill(false);
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setShowPill(false);
    setProgress(18);

    trickleRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = prev < 45 ? 11 : prev < 70 ? 6 : 2.2;
        return Math.min(88, prev + step);
      });
    }, 180);

    // Only surface the floating pill if the route takes longer than 240ms
    pillTimerRef.current = window.setTimeout(() => {
      if (activeRef.current) setShowPill(true);
    }, 240);

    // Safety fallback so the bar can never stall indefinitely
    safetyTimerRef.current = window.setTimeout(() => {
      done();
    }, 9000);
  }, [clearTimers, done]);

  // Complete loader whenever the App Router finishes updating pathname/query
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const prevRouteKeyRef = useRef(routeKey);

  useEffect(() => {
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      done();
    }
  }, [routeKey, done]);

  // Intercept internal anchor clicks & browser history navigation
  useEffect(() => {
    function handleClick(e: MouseEvent): void {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;
      const targetAttr = anchor.getAttribute('target');
      if (targetAttr && targetAttr !== '_self') return;

      const rawHref = anchor.getAttribute('href') ?? '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;

      const currentUrl = new URL(window.location.href);
      if (
        nextUrl.pathname === currentUrl.pathname &&
        nextUrl.search === currentUrl.search
      ) {
        return;
      }

      start();
    }

    function handlePopState(): void {
      start();
    }

    document.addEventListener('click', handleClick, true);
    window.addEventListener('popstate', handlePopState);
    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('popstate', handlePopState);
      clearTimers();
    };
  }, [start, clearTimers]);

  if (!visible) return null;

  return (
    <div aria-hidden={!showPill} className="pointer-events-none fixed inset-x-0 top-0 z-[120]">
      {/* Ultra-thin glowing Gold → Emerald progress bar */}
      <div className="h-[2.5px] w-full bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-[#0f5132] via-[#c8a24a] to-[#e6cb85] shadow-[0_0_12px_rgba(200,162,74,0.65)] transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none"
          style={{
            width: `${progress}%`,
            opacity: progress >= 100 ? 0 : 1,
          }}
        />
      </div>

      {/* Subtle delayed pill indicator for slower server transitions */}
      {showPill ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-surface/92 px-3 py-1.5 text-[11px] font-semibold text-fg shadow-lg backdrop-blur-md transition-opacity duration-200"
        >
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand/25 border-t-accent-gold" />
          <span>Memuat halaman…</span>
        </div>
      ) : null}
    </div>
  );
}
