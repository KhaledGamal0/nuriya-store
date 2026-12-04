// Small UI rules that are easy to break by accident (Khaled, Dec 4 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("app/globals.css", "utf8");

test("the phone's own pull-to-refresh is never switched off on the page", () => {
  const pageRules = css.match(/(^|\n)\s*(html|body)[^{]*\{[^}]*\}/g) ?? [];
  for (const rule of pageRules) assert.ok(!/overscroll-behavior(-y)?\s*:\s*(none|contain)/.test(rule), `blocks pull-to-refresh: ${rule.trim()}`);
});

test("home cards swipe one photo at a time, and their bars fade when idle", () => {
  assert.match(css, /\.pcg\s*\{[^}]*scroll-snap-type:\s*x mandatory/);
  assert.match(css, /\.pcg-i\s*\{[^}]*scroll-snap-stop:\s*always/);
  assert.match(css, /\.pcg-bar\s*\{[^}]*opacity:\s*0/);
  const card = readFileSync("components/CardPhotos.tsx", "utf8");
  assert.match(card, /setTimeout\(\(\) => setShown\(false\), 1500\)/, "bars hide 1.5 s after swiping stops");
});

test("nothing takes over scrolling: no touchmove/wheel listeners in the site's components (Dec 4 2026 lesson)", async () => {
  const { readdirSync } = await import("node:fs");
  for (const f of readdirSync("components").filter((n) => /\.tsx?$/.test(n))) {
    const src = readFileSync(`components/${f}`, "utf8");
    assert.ok(!/addEventListener\(\s*["'](touchmove|wheel)["']/.test(src), `${f} listens to touchmove/wheel`);
  }
});

test("one brand loader: the header logo writes itself on page load and on slow page changes only", () => {
  assert.match(css, /\.hdr \.logo-ink\s*\{[^}]*animation:\s*logo-write/);
  assert.match(css, /html\.nav-busy \.hdr \.logo-ink\s*\{[^}]*infinite/);
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^}]*\.hdr \.logo-ink/);
  const nav = readFileSync("components/NavLoader.tsx", "utf8");
  assert.match(nav, /SHOW_AFTER = 150/, "fast page changes must not flash the loader");
  assert.match(nav, /GIVE_UP = \d{4}/, "the loader always stops");
});

test("the faint logo layer is hidden unless a page change is loading", () => {
  assert.match(css, /\.logo-w > \.logo-ghost\s*\{[^}]*display:\s*none/);
  assert.match(css, /html\.nav-busy \.hdr \.logo-w > \.logo-ghost\s*\{[^}]*display:\s*block/);
});
