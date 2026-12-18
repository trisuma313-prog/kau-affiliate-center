"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const TAB_ORDER = [
  "/products",
  "/sales",
  "/ranking",
  "/ai-studio",
  "/laporan-wa",
  "/office",
];

function shouldIgnoreSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return true;
  if (
    target.closest(
      "input, textarea, select, button, a, canvas, [data-no-swipe], .overflow-x-auto"
    )
  ) {
    return true;
  }
  return false;
}

export default function SwipeTabNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const startX = useRef(0);
  const startY = useRef(0);
  const ignoring = useRef(false);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || shouldIgnoreSwipe(e.target)) {
        ignoring.current = true;
        return;
      }
      ignoring.current = false;
      startX.current = e.touches[0].clientX;
      startY.current = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (ignoring.current || e.changedTouches.length !== 1) return;
      if (pathname?.startsWith("/office")) return;
      const currentIdx = TAB_ORDER.findIndex((p) => pathname?.startsWith(p));
      if (currentIdx === -1) return;

      const dx = e.changedTouches[0].clientX - startX.current;
      const dy = e.changedTouches[0].clientY - startY.current;

      // Minimal geser 75px dan harus dominan horizontal
      if (Math.abs(dx) < 75 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

      if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
        router.push(TAB_ORDER[currentIdx + 1]);
      } else if (dx > 0 && currentIdx > 0) {
        router.push(TAB_ORDER[currentIdx - 1]);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [pathname, router]);

  return null;
}