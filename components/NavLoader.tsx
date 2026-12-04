"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SHOW_AFTER = 150; // ms: fast page changes never flash the loader
const GIVE_UP = 8000; // ms: never leave it running if a page change fails
let firstLoad = true; // the first page of this visit (a reload is only ever the first page)

/**
 * Brand loader for page changes (Khaled, Dec 4 2026): when a page takes longer than 150 ms to appear, the header
 * logo writes itself (CSS only, html.nav-busy) until the new page is shown. Listens to clicks only — never to
 * scrolling or touch movement, so scrolling stays native and smooth.
 */
export function NavLoader() {
  const path = usePathname();

  useEffect(() => {
    document.documentElement.classList.remove("nav-busy");
    // Never leave "#shop" (or any #section) in the address (Khaled, Dec 4 2026): otherwise a later reload jumps
    // back to that section instead of opening where the shopper is. A reload opens at the top; a link that
    // arrives with a section scrolls there first, then the address is tidied without moving the page.
    if (!location.hash) return;
    const clean = () => history.replaceState(history.state, "", location.pathname + location.search);
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (firstLoad && nav?.type === "reload") {
      clean();
      window.scrollTo(0, 0);
    } else {
      const t = window.setTimeout(clean, 900);
      firstLoad = false;
      return () => window.clearTimeout(t);
    }
    firstLoad = false;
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
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) {
        // Same page, a section link ("Shop now"): scroll there smoothly without writing "#shop" into the address.
        const target = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
        if (target) {
          e.preventDefault();
          e.stopPropagation(); // capture phase: the link itself must not add the "#section" to the address
          const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        }
        return;
      }
      window.clearTimeout(show);
      window.clearTimeout(stop);
      const from = location.pathname;
      show = window.setTimeout(() => {
        if (location.pathname === from) root.classList.add("nav-busy");
      }, SHOW_AFTER);
      stop = window.setTimeout(() => root.classList.remove("nav-busy"), GIVE_UP);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.clearTimeout(show);
      window.clearTimeout(stop);
    };
  }, []);

  return null;
}
