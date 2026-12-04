"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SHOW_AFTER = 150; // ms: fast page changes never flash the loader
const GIVE_UP = 8000; // ms: never leave it running if a page change fails

/**
 * Brand loader for page changes (Khaled, Dec 4 2026): when a page takes longer than 150 ms to appear, the header
 * logo writes itself (CSS only, html.nav-busy) until the new page is shown. Listens to clicks only — never to
 * scrolling or touch movement, so scrolling stays native and smooth.
 */
export function NavLoader() {
  const path = usePathname();

  useEffect(() => {
    document.documentElement.classList.remove("nav-busy");
  }, [path]);

  useEffect(() => {
    const root = document.documentElement;
    let show: number | undefined;
    let stop: number | undefined;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      window.clearTimeout(show);
      window.clearTimeout(stop);
      const from = location.pathname;
      show = window.setTimeout(() => {
        if (location.pathname === from) root.classList.add("nav-busy");
      }, SHOW_AFTER);
      stop = window.setTimeout(() => root.classList.remove("nav-busy"), GIVE_UP);
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      window.clearTimeout(show);
      window.clearTimeout(stop);
    };
  }, []);

  return null;
}
