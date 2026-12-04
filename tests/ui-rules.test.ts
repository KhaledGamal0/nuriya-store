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
