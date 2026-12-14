"use client";

import { useEffect } from "react";

/**
 * Ambient CollaBrains-style paper backdrop with a soft violet radial glow
 * that drifts gently with the pointer (disabled when reduced motion is preferred).
 */
export function Atmosphere() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      if (frame) return;
      const x = (event.clientX / window.innerWidth) * 100;
      const y = (event.clientY / window.innerHeight) * 100;
      frame = window.requestAnimationFrame(() => {
        document.documentElement.style.setProperty("--mx", `${x.toFixed(1)}%`);
        document.documentElement.style.setProperty("--my", `${y.toFixed(1)}%`);
        frame = 0;
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return <div className="atmosphere no-print" aria-hidden="true" />;
}
