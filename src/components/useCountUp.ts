"use client";

import { useEffect, useState } from "react";

/**
 * Smoothly animates a number from 0 to `target` using easeOutCubic.
 * Respects `prefers-reduced-motion` and stays hydration-safe by initializing
 * to `target` on first render when `animate` is false, or rolling smoothly on mount/change.
 */
export function useCountUp(target: number, durationMs = 680, key?: string | number): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }

    let raf = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setValue(target);
      }
    };

    setValue(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, key]);

  return value;
}
