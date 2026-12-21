"use client";

import { useEffect, useRef } from "react";

/**
 * Page-wide decorative background:
 * drifting colour orbs + dot grid + film grain + a soft glow that follows the cursor.
 * Pure decoration (aria-hidden); the cursor glow is skipped for touch devices
 * and for people who prefer reduced motion.
 */
export function Background() {
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = glow.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (reduce || !fine) return;

    let raf = 0;
    let x = 0;
    let y = 0;
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.transform = `translate3d(${x - 320}px, ${y - 320}px, 0)`;
        el.style.opacity = "1";
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="orb orb-a" />
      <div className="orb orb-b" />
      <div className="orb orb-c" />
      <div className="orb orb-d" />
      <div className="bg-dots absolute inset-0" />
      <div ref={glow} className="cursor-glow" />
      <div className="bg-grain absolute inset-0" />
    </div>
  );
}
