import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router';

/** A short fade between pages. Also moves focus and scroll to the top, as a full page load would. */
export function PageFade() {
  const { pathname } = useLocation(), ref = useRef<HTMLDivElement>(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0); ref.current?.focus({ preventScroll: true });
  }, [pathname]);
  return <motion.div ref={ref} tabIndex={-1} key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}><Outlet /></motion.div>;
}
export const SkipLink = () => <a href="#main" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>;
