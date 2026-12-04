"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const THRESHOLD = 90; // px of finger travel that fully writes the logo and triggers a refresh
const MAX = 140;
const MIN_BUSY = 1100; // the logo writes itself at least once, so the refresh is felt

/**
 * Nuriya pull-to-refresh (Khaled, Dec 4 2026). At the very top of a page, pull down: the header logo empties and
 * writes itself again from left to right as the finger moves; let go past the line and it keeps writing while the
 * page fetches fresh prices and stock (router.refresh: no white flash, no full reload). Also works inside
 * Instagram's in-app browser, which has no pull-to-refresh of its own. Does nothing while a panel is open,
 * during sideways swipes (photo galleries) or when the page is not at the top.
 */
export function PullRefresh() {
  const router = useRouter();
  useEffect(() => {
    const root = document.documentElement;
    let startX = 0;
    let startY = 0;
    let armed = false;
    let pulling = false;
    let busy = false;
    let dist = 0;
    let buzzed = false;
    const set = (d: number) => {
      dist = d;
      root.style.setProperty("--ptr", String(Math.min(1, d / THRESHOLD)));
      root.style.setProperty("--ptr-y", `${Math.round(d * 0.5)}px`);
    };
    const reset = () => {
      pulling = false;
      root.classList.remove("ptr-pull");
      root.style.removeProperty("--ptr");
      root.style.removeProperty("--ptr-y");
    };
    const onStart = (e: TouchEvent) => {
      armed = !busy && e.touches.length === 1 && window.scrollY <= 0 && !document.querySelector("dialog[open]");
      if (!armed) return;
      startX = e.touches[0]!.clientX;
      startY = e.touches[0]!.clientY;
      buzzed = false;
    };
    const onMove = (e: TouchEvent) => {
      if (!armed) return;
      const dy = e.touches[0]!.clientY - startY;
      const dx = e.touches[0]!.clientX - startX;
      if (!pulling) {
        if (dy < 8) {
          if (dy < 0 || Math.abs(dx) > 8) armed = false; // scrolling up or swiping sideways: not a pull
          return;
        }
        if (Math.abs(dx) > dy || window.scrollY > 0) { armed = false; return; }
        pulling = true;
        root.classList.add("ptr-pull");
      }
      e.preventDefault(); // the page itself must not move while we pull
      const d = Math.min(MAX, Math.max(0, dy - 8) * 0.65);
      set(d);
      if (d >= THRESHOLD && !buzzed) { buzzed = true; navigator.vibrate?.(8); }
    };
    const onEnd = () => {
      if (!pulling) return;
      armed = false;
      if (dist < THRESHOLD) { reset(); return; }
      busy = true;
      reset();
      root.classList.add("ptr-busy");
      router.refresh();
      window.setTimeout(() => {
        root.classList.remove("ptr-busy");
        busy = false;
      }, MIN_BUSY);
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      reset();
    };
  }, [router]);
  return null;
}
