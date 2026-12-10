"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";

type TransitionContextType = {
  startTransition: (callback: () => void, direction?: "forward" | "backward") => void;
};

const TransitionContext = createContext<TransitionContextType | undefined>(undefined);

export function useTransition() {
  const context = useContext(TransitionContext);
  if (!context) {
    throw new Error("useTransition must be used within a TransitionProvider");
  }
  return context;
}

const EASE_DOOR = [0.85, 0, 0.15, 1] as const;
const COVER_DURATION = 1.0; // seconds, each layer's slide-in
const TOP_DELAY = 0.1; // seconds, top layer starts after the bottom one
const EXIT_DURATION = 0.55; // seconds, fade-out once the new page is in
// Whole page change ≈ cover (1.1s) + route render + fade (0.6s) ≈ 1.8s.
/** Time until both layers fully cover the screen; the route change starts then. */
const COVER_MS = Math.round((COVER_DURATION + TOP_DELAY) * 1000);
/** If the new page has not mounted by then, drop the overlay so the site is never locked. */
const FAILSAFE_MS = 4000;

export default function TransitionProvider({ children }: { children: ReactNode }) {
  const [isAnimating, setIsAnimating] = useState(false);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const pathname = usePathname();
  const lastPathname = useRef(pathname);
  const busy = useRef(false);
  /** True once the route change for the current transition has been requested. */
  const pushed = useRef(false);
  const coverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failsafeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const finish = useCallback(() => {
    clearTimeout(coverTimer.current);
    clearTimeout(failsafeTimer.current);
    busy.current = false;
    pushed.current = false;
    setIsAnimating(false);
  }, []);

  // The new page has mounted: start the fade-out.
  // A pathname change before our push is a different navigation landing late
  // (for example one the failsafe gave up on): keep going to the clicked page.
  // A redirect back to the current path never changes pathname; the failsafe covers it.
  useEffect(() => {
    if (pathname !== lastPathname.current) {
      lastPathname.current = pathname;
      if (busy.current && pushed.current) finish();
    }
  }, [pathname, finish]);

  useEffect(
    () => () => {
      clearTimeout(coverTimer.current);
      clearTimeout(failsafeTimer.current);
    },
    []
  );

  const startTransition = useCallback((callback: () => void, dir: "forward" | "backward" = "forward") => {
    // Ignore repeat clicks while a transition is running.
    if (busy.current) return;
    busy.current = true;
    setDirection(dir);
    setIsAnimating(true);
    coverTimer.current = setTimeout(() => {
      pushed.current = true;
      callback(); // triggers the route change once the screen is covered
      failsafeTimer.current = setTimeout(finish, FAILSAFE_MS);
    }, COVER_MS);
  }, [finish]);

  const value = useMemo(() => ({ startTransition }), [startTransition]);

  return (
    <TransitionContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {isAnimating && (
          <>
            {/* BOTTOM LAYER */}
            <motion.div
              key="slide-door-bottom"
              data-testid="page-transition"
              initial={{ x: direction === "forward" ? "-100%" : "100%", opacity: 1 }}
              animate={{
                x: "0%",
                opacity: 1,
                transition: { duration: COVER_DURATION, ease: EASE_DOOR, delay: 0 },
              }}
              exit={{
                opacity: 0,
                transition: { duration: EXIT_DURATION, ease: "easeInOut", delay: 0.05 },
              }}
              className="fixed inset-0 z-[9998] pointer-events-none"
              style={{ backgroundColor: "#F5F1E9" }}
            />

            {/* TOP LAYER */}
            <motion.div
              key="slide-door-top"
              data-testid="page-transition"
              initial={{ x: direction === "forward" ? "-100%" : "100%", opacity: 1 }}
              animate={{
                x: "0%",
                opacity: 1,
                transition: { duration: COVER_DURATION, ease: EASE_DOOR, delay: TOP_DELAY },
              }}
              exit={{
                opacity: 0,
                transition: { duration: EXIT_DURATION + 0.05, ease: "easeInOut", delay: 0 },
              }}
              className="fixed inset-0 z-[9999] pointer-events-none"
              style={{ backgroundColor: "#01563f" }}
            />
          </>
        )}
      </AnimatePresence>
    </TransitionContext.Provider>
  );
}
