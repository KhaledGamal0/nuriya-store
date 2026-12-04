// Automated UI/UX audit. Runs in CI against the production build (next start).
// For every page and key interaction, on a phone and a desktop, it records:
//   screenshots · accessibility violations (axe, WCAG 2.2 AA) · sideways scrolling · tap targets under 44px ·
//   console/page errors · images without alt text · header alignment.
// Output: ui-report/report.md, ui-report/report.json, ui-report/shots/*.png
import { chromium } from "playwright";
import * as axeModule from "@axe-core/playwright";
import fs from "node:fs/promises";

const AxeBuilder = axeModule.AxeBuilder ?? axeModule.default?.default ?? axeModule.default;
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "ui-report";
await fs.mkdir(`${OUT}/shots`, { recursive: true });

const VIEWPORTS = {
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

const PAGES = [
  ["home", "/"],
  ["product-white", "/quiet-confidence/white"],
  ["product-burgundy", "/quiet-confidence/burgundy"],
  ["size-guide", "/size-guide"],
  ["returns", "/returns"],
  ["checkout-empty", "/checkout"],
  ["not-found", "/this-page-does-not-exist"],
];

const findings = [];
const add = (vp, where, kind, detail) => findings.push({ vp, where, kind, detail });

async function checks(page, vp, where) {
  const r = await page.evaluate(() => {
    const out = { overflow: 0, small: [], noAlt: [], header: null };
    out.overflow = document.documentElement.scrollWidth - window.innerWidth;
    const visible = (el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0 && !el.closest("dialog:not([open])");
    };
    for (const el of document.querySelectorAll("a, button, input, select, textarea, summary, [role=button]")) {
      if (!visible(el)) continue;
      if (el.closest("[inert], [aria-hidden='true']")) continue; // not reachable by people (e.g. the bot trap)
      if (el.closest("p, li, td") && el.tagName === "A") continue; // inline text links are exempt (WCAG 2.5.8)
      const b = el.getBoundingClientRect();
      if (b.width < 44 - 0.5 || b.height < 44 - 0.5) {
        if (el.type === "hidden" || el.type === "radio") continue;
        out.small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || el.name || "").trim().slice(0, 30)}" ${Math.round(b.width)}×${Math.round(b.height)}`);
      }
    }
    for (const img of document.querySelectorAll("img")) if (!img.hasAttribute("alt")) out.noAlt.push(img.getAttribute("src")?.slice(0, 60));
    const hdr = document.querySelector(".hdr-in");
    if (hdr) {
      const wrap = hdr.getBoundingClientRect();
      const kids = [...hdr.children].map((k) => {
        const first = [...k.querySelectorAll("a, button")].find((el) => el.getBoundingClientRect().width > 0) ?? k;
        const target = first.tagName === "A" && !first.querySelector("svg") ? first : first.querySelector("svg") ?? first;
        const sides = [...k.querySelectorAll("a, button")].filter((el) => el.getBoundingClientRect().width > 0);
        const last = sides[sides.length - 1] ?? k;
        const lastTarget = last.tagName === "A" && !last.querySelector("svg") ? last : last.querySelector("svg") ?? last;
        const b = { left: target.getBoundingClientRect().left, right: lastTarget.getBoundingClientRect().right, top: target.getBoundingClientRect().top, height: target.getBoundingClientRect().height };
        return { left: Math.round(b.left - wrap.left), right: Math.round(wrap.right - b.right), cy: Math.round(b.top + b.height / 2) };
      });
      const pad = parseFloat(getComputedStyle(hdr).paddingLeft);
      out.header = { pad, kids };
    }
    return out;
  });
  if (r.overflow > 1) add(vp, where, "sideways-scroll", `page is ${r.overflow}px wider than the screen`);
  // The light colour is called White (Khaled, Oct 7 2026): no screen may say "cream".
  const said = await page.evaluate(() => (document.body.innerText.match(/\bcream(y)?\b/i) || [null])[0]);
  if (said) add(vp, where, "wording", `screen says "${said}" — the colour is called White`);
  for (const s of r.small) add(vp, where, "small-tap-target", s);
  for (const s of r.noAlt) add(vp, where, "image-without-alt", s);
  if (r.header && where === "home") {
    const [menu, logo, bag] = r.header.kids;
    if (menu && Math.abs(menu.left - r.header.pad) > 2) add(vp, where, "header-alignment", `menu icon is ${menu.left}px from the edge, gutter is ${r.header.pad}px`);
    if (bag && Math.abs(bag.right - r.header.pad) > 2) add(vp, where, "header-alignment", `bag icon is ${bag.right}px from the edge, gutter is ${r.header.pad}px`);
    if (menu && logo && bag && (Math.abs(menu.cy - logo.cy) > 2 || Math.abs(bag.cy - logo.cy) > 2)) add(vp, where, "header-alignment", "icons and logo are not vertically centered on one line");
    if (logo && Math.abs(logo.left - logo.right) > 2) add(vp, where, "header-alignment", `logo off-center by ${Math.abs(logo.left - logo.right) / 2}px`);
  }
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  for (const v of axe.violations) add(vp, where, `a11y:${v.id}`, `${v.impact} · ${v.help} · ${v.nodes.length}× e.g. ${v.nodes[0]?.target.join(" ")}`);
}

const pending = new Map();
async function step(vp, name, fn) {
  try {
    await fn();
  } catch (e) {
    const open = [...pending.entries()].map(([u, t0]) => `${u.replace(BASE, "")} (${Math.round((Date.now() - t0) / 1000)}s)`).slice(0, 6);
    add(vp, name, "audit-step-failed", `${String(e.message).split("\n")[0].slice(0, 120)} · still loading: ${open.join(", ") || "nothing"}`);
  }
}

// ---------- Every photo on every screen ----------
const photos = [];
/** Scroll the whole page and swipe every gallery like a customer, then require that every photo a person
 * could see has really loaded. (The second card photo shows on mouse hover only, so it is skipped.) */
// Everything visible on the first screen must be fully sharp and opaque on arrival (no blur, no fade still running):
// a scroll reveal must never touch what the visitor sees first.
async function firstScreenSharp(page, vp, where) {
  await page.waitForTimeout(1200); // let the short hero glide finish
  const soft = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("main *, header *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.top >= innerHeight - 170 || r.bottom <= 0) continue; // the last 160px may still be revealing
      const cs = getComputedStyle(el);
      if (Number(cs.opacity) < 0.99 || (cs.filter && cs.filter !== "none")) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} (opacity ${cs.opacity}, filter ${cs.filter})`);
    }
    return out.slice(0, 3);
  });
  if (soft.length) add(vp, where, "first-screen-not-sharp", soft.join("; "));
}

async function photoCheck(page, vp, where, { scroll = true, scope = "body" } = {}) {
  if (scroll) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 450) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(120);
    }
    const slides = await page.locator(".gal-i").count();
    for (let i = 0; i < slides; i++) {
      await page.evaluate((k) => {
        const g = document.querySelector(".gal");
        if (g) g.scrollTo({ left: k * g.clientWidth });
      }, i);
      await page.waitForTimeout(150);
    }
  }
  await page.waitForTimeout(1500);
  const r = await page.evaluate((sel) => {
    let checked = 0;
    const bad = [];
    for (const img of document.querySelectorAll(`${sel} img`)) {
      if (img.matches(".pc-ph img + img") || img.closest("dialog:not([open])") || getComputedStyle(img).display === "none") continue;
      const b = img.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      checked++;
      if (!(img.complete && img.naturalWidth > 0)) bad.push((img.getAttribute("alt") || img.currentSrc || img.src).slice(0, 50));
    }
    return { checked, bad };
  }, scope);
  photos.push({ vp, where, checked: r.checked, bad: r.bad.length });
  if (r.bad.length) add(vp, where, "photo", `${r.bad.length} of ${r.checked} photos did not load: ${r.bad.join(" | ")}`);
  if (scroll) await page.evaluate(() => window.scrollTo(0, 0));
}

async function shot(page, name) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/shots/${name}.png`, fullPage: true });
}

// Launch-day sale: popup appears once, is accessible (focus inside, Escape closes), prices show the sale,
// the product page shows the countdown line, and nothing shows once the sale is off.
// Nov 22 2026: a size with 5 or fewer pieces shows "Only X left" on its size button; 6 or more shows nothing.
async function lowStockCheck(browser) {
  if (!process.env.DATABASE_URL) return;
  const { default: postgres } = await import("postgres");
  const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
  const refresh = () => fetch(BASE + "/api/revalidate", { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` } });
  const f = (detail) => add("mobile", "low-stock", "flow", detail);
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, popup: false });
  const page = await ctx.newPage();
  const [v] = await sql`SELECT v.id, v.stock_on_hand, v.track_inventory FROM variants v JOIN colorways c ON c.id = v.colorway_id WHERE c.code = 'burgundy' AND v.size = 'L/XL'`;
  if (!v) return f("test data has no Burgundy L/XL");
  try {
    await sql`UPDATE variants SET track_inventory = true, stock_on_hand = stock_reserved + 3 WHERE id = ${v.id}`;
    await refresh();
    await page.goto(BASE + "/quiet-confidence/burgundy", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    if (await page.locator("dialog[open]").count()) await page.keyboard.press("Escape"); // offer popup, if one runs
    const btn = page.locator(".opt", { hasText: "L/XL" });
    if (!/Only 3 left/.test((await btn.textContent()) ?? "")) f('size L/XL with 3 pieces does not show "Only 3 left"');
    if (/left/i.test((await page.locator(".opt", { hasText: "S/M" }).textContent()) ?? "")) f("a size with plenty of stock shows a stock note");
    await page.locator("#size-group").scrollIntoViewIfNeeded();
    await shot(page, "mobile-low-stock");
  } finally {
    await sql`UPDATE variants SET stock_on_hand = ${v.stock_on_hand}, track_inventory = ${v.track_inventory} WHERE id = ${v.id}`;
    await refresh();
    await ctx.close();
    await sql.end();
  }
}

async function saleCheck(browser) {
  if (!process.env.DATABASE_URL) return;
  const { default: postgres } = await import("postgres");
  const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
  const refresh = () => fetch(BASE + "/api/revalidate", { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` } });
  const f = (detail, kind = "flow") => add("mobile", "sale", kind, detail);
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, popup: true });
  const page = await ctx.newPage();
  try {
    await sql`UPDATE products SET sale_price_piasters = 90000, sale_starts_at = now() - interval '1 minute', sale_ends_at = now() + interval '30 hours' WHERE slug = 'quiet-confidence'`;
    await refresh();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const dlg = page.locator("dialog[open]:has(.lo)");
    await dlg.waitFor({ timeout: 6000 }).catch(() => f("sale popup did not appear on the home page"));
    if (await dlg.isVisible()) {
      await page.waitForTimeout(1300);
      const text = await dlg.innerText();
      for (const want of ["Black Friday", "Save 300 EGP", "900 EGP", "1,200 EGP", "Shop the offer"]) if (!text.includes(want)) f(`popup does not show "${want}"`);
      if (!/\d\d\s*Secs/i.test(text)) f("popup countdown is not running");
      if (!(await page.evaluate(() => document.activeElement?.closest("dialog") !== null))) f("focus did not move into the popup", "a11y");
      await shot(page, "mobile-sale-popup");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      if (await dlg.isVisible()) f("Escape did not close the popup", "a11y");
    }
    // "Shop the offer" lands on the products section of the home page.
    const p2 = await ctx.newPage();
    await p2.goto(BASE + "/", { waitUntil: "networkidle" });
    const d2 = p2.locator("dialog[open]:has(.lo)");
    if (await d2.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await d2.getByRole("button", { name: "Shop the offer" }).click();
      await p2.waitForTimeout(1500);
      const top = await p2.evaluate(() => document.getElementById("shop")?.getBoundingClientRect().top ?? 9999);
      if (Math.abs(top) > 120) f(`"Shop the offer" did not bring the products into view (section top at ${Math.round(top)}px)`);
    }
    await p2.close();
    await page.goto(BASE + "/quiet-confidence/white", { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    if (await page.locator("dialog[open]:has(.lo)").count()) f("popup showed again in the same visit");
    const pdp = await page.evaluate(() => document.querySelector(".info")?.textContent ?? "");
    if (!pdp.includes("900 EGP")) f("product page does not show the 900 EGP sale price");
    if (!/Black Friday.*ends in/.test(pdp)) f("product page does not show the sale countdown line");
    // Nov 20 2026: small "Sale" label on the photos (top-right) while the sale runs.
    const tag = (await page.locator(".gal-wrap > .tag").textContent().catch(() => "")) ?? "";
    if (!/^sale$/i.test(tag.trim())) f("product photos do not show the Sale label");
    // Nov 20 2026: Material section (asked often by customers) opens and shows the fabric.
    const mat = page.locator(".acc summary", { hasText: "Material" });
    if (!(await mat.count())) f("product page has no Material section");
    else {
      await mat.click();
      if (!(await page.getByText(/Melton fabric/).isVisible())) f("Material section does not show the fabric");
    }
    await shot(page, "mobile-sale-product");
    await page.goto(BASE + "/checkout", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    if (await page.locator("dialog[open]:has(.lo)").count()) f("popup must never show on checkout");
  } finally {
    await sql`UPDATE products SET sale_price_piasters = NULL, sale_starts_at = NULL, sale_ends_at = NULL WHERE slug = 'quiet-confidence'`;
    await refresh();
    await sql.end();
    await ctx.close();
  }
}

// Limited-pieces offer popup: first page of a visit (here a product page), real pieces-left count, no countdown.
async function offerCheck(browser) {
  if (!db) return;
  const f = (detail, kind = "flow") => add("mobile", "offer", kind, detail);
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, popup: true });
  const page = await ctx.newPage();
  const sql = (await import("postgres")).default(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
  const refresh = () => fetch(BASE + "/api/revalidate", { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` } });
  // Remember the product's prices exactly, so the later tests (buy flow, stress) see the same state as before.
  const [before] = await sql`SELECT price_piasters, compare_at_piasters, offer_pieces_limit, offer_started_at FROM products WHERE slug = 'quiet-confidence'`;
  // Pages are pre-built and refreshed in the background: fetch once after a change so the next visit gets the new page.
  const warm = async () => { await refresh(); for (const u of ["/", "/quiet-confidence/burgundy"]) await fetch(BASE + u).catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); for (const u of ["/", "/quiet-confidence/burgundy"]) await fetch(BASE + u).catch(() => {}); };
  try {
    await sql`UPDATE products SET price_piasters = 100000, compare_at_piasters = 120000, offer_pieces_limit = 7, offer_started_at = now(),
              sale_price_piasters = NULL, sale_starts_at = NULL, sale_ends_at = NULL WHERE slug = 'quiet-confidence'`;
    await warm();
    await page.goto(BASE + "/quiet-confidence/burgundy", { waitUntil: "networkidle" });
    const dlg = page.locator("dialog[open]:has(.lo)");
    await dlg.waitFor({ timeout: 6000 }).catch(() => f("offer popup did not appear on the first page (burgundy product)"));
    if (await dlg.isVisible()) {
      const text = await dlg.innerText();
      for (const want of ["Limited launch offer", "17% off", "1,000 EGP", "1,200 EGP", "Limited pieces left at this price", "Order now"]) if (!text.toLowerCase().includes(want.toLowerCase())) f(`offer popup does not show "${want}"`);
      if (/Ends in/.test(text)) f("offer popup must not show a countdown");
      await shot(page, "mobile-offer-popup");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      if (await dlg.isVisible()) f("Escape did not close the offer popup", "a11y");
    }
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    if (await page.locator("dialog[open]:has(.lo)").count()) f("offer popup showed again in the same visit");
    // When the last offer piece is gone, the popup is gone too.
    await sql`UPDATE products SET price_piasters = 120000, compare_at_piasters = NULL, offer_pieces_limit = NULL WHERE slug = 'quiet-confidence'`;
    await warm();
    const c3 = await browser.newContext({ ...VIEWPORTS.mobile, popup: true });
    const p3 = await c3.newPage();
    await p3.goto(BASE + "/", { waitUntil: "networkidle" });
    await p3.waitForTimeout(1800);
    if (await p3.locator("dialog[open]:has(.lo)").count()) f("offer popup shows although the offer has ended");
    if (await p3.locator(".pc-ph .tag").count()) f("sale label still on the photos although the offer has ended");
    await c3.close();
  } finally {
    await sql`UPDATE products SET price_piasters = ${before.price_piasters}, compare_at_piasters = ${before.compare_at_piasters},
              offer_pieces_limit = ${before.offer_pieces_limit}, offer_started_at = ${before.offer_started_at} WHERE slug = 'quiet-confidence'`;
    await warm();
    await sql.end();
    await ctx.close();
  }
}

// Price change in the database -> refresh -> the product page shows the new price; browsing stays fast.
async function refreshCheck(browser) {
  if (!process.env.DATABASE_URL) return;
  const { default: postgres } = await import("postgres");
  const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
  const refresh = (secret) => fetch(BASE + "/api/revalidate", { method: "POST", headers: { authorization: `Bearer ${secret}` } });
  const ctx = await browser.newContext(VIEWPORTS.mobile);
  const page = await ctx.newPage();
  try {
    if ((await refresh("wrong")).status !== 401) add("mobile", "refresh", "security", "refresh endpoint accepted a wrong secret");
    await sql`UPDATE products SET price_piasters = 125000 WHERE slug = 'quiet-confidence'`;
    if ((await refresh(process.env.REVALIDATE_SECRET)).status !== 200) add("mobile", "refresh", "flow", "refresh endpoint rejected the right secret");
    await page.goto(BASE + "/quiet-confidence/white");
    await page.waitForTimeout(1500);
    await page.goto(BASE + "/quiet-confidence/white", { waitUntil: "networkidle", timeout: 20000 });
    if (!(await page.getByText("1,250 EGP").first().isVisible())) add("mobile", "refresh", "flow", "new price did not show after refresh");
    for (const path of ["/", "/returns", "/quiet-confidence/burgundy", "/size-guide", "/"]) {
      const t0 = Date.now();
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 20000 }).catch(() => add("mobile", "refresh", "flow", `${path} did not settle after a refresh`));
      if (Date.now() - t0 > 8000) add("mobile", "refresh", "speed", `${path} took ${Date.now() - t0}ms after a refresh`);
    }
  } finally {
    await sql`UPDATE products SET price_piasters = 100000 WHERE slug = 'quiet-confidence'`;
    await refresh(process.env.REVALIDATE_SECRET);
    await sql.end();
    await ctx.close();
  }
}

// Server-level checks: security headers, caching, SEO tags, sitemap, robots, 404 status.
async function techChecks() {
  const f = (where, detail, kind = "tech") => add("server", where, kind, detail);
  const home = await fetch(BASE + "/");
  const h = (n) => home.headers.get(n) ?? "";
  if (!h("strict-transport-security").includes("max-age")) f("/", "missing Strict-Transport-Security header", "security");
  if (h("x-frame-options") !== "DENY") f("/", "missing X-Frame-Options: DENY", "security");
  if (h("x-content-type-options") !== "nosniff") f("/", "missing X-Content-Type-Options: nosniff", "security");
  if (!h("referrer-policy")) f("/", "missing Referrer-Policy", "security");
  if (h("x-powered-by")) f("/", "X-Powered-By header leaks the framework", "security");
  const cc = h("cache-control");
  if (!/s-maxage|max-age=\d{3,}/.test(cc)) f("/", `home page is not cacheable by the CDN (Cache-Control: ${cc || "none"})`, "speed");
  for (const path of ["/", "/quiet-confidence/white", "/quiet-confidence/burgundy", "/size-guide", "/returns"]) {
    const html = await (await fetch(BASE + path)).text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    if (!title || title.length > 70) f(path, `page title missing or too long: "${title}"`, "seo");
    if (!/<meta name="description" content="[^"]{20,}/.test(html)) f(path, "meta description missing or too short", "seo");
    if (!/<meta property="og:image"/.test(html)) f(path, "no share image (og:image)", "seo");
    if (!/<html lang="en"/.test(html)) f(path, "html lang attribute missing", "seo");
    if (path.startsWith("/quiet-confidence/")) {
      const ld = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)?.[1];
      try {
        const data = JSON.parse(ld ?? "");
        if (data["@type"] !== "Product" || data.offers?.priceCurrency !== "EGP" || !(data.offers?.price > 0)) f(path, "product structured data incomplete", "seo");
      } catch {
        f(path, "product structured data missing or invalid", "seo");
      }
    }
  }
  const robots = await (await fetch(BASE + "/robots.txt")).text();
  if (!/Disallow: \/checkout/.test(robots) || !/Sitemap:/.test(robots)) f("/robots.txt", "robots.txt should block /checkout and list the sitemap", "seo");
  const sitemap = await (await fetch(BASE + "/sitemap.xml")).text();
  for (const path of ["/quiet-confidence/white", "/quiet-confidence/burgundy", "/size-guide", "/returns"]) if (!sitemap.includes(path)) f("/sitemap.xml", `sitemap is missing ${path}`, "seo");
  const old = await fetch(BASE + "/quiet-confidence/cream", { redirect: "manual" });
  if (![301, 308].includes(old.status) || !String(old.headers.get("location")).endsWith("/quiet-confidence/white")) f("/quiet-confidence/cream", `old address should redirect permanently to /quiet-confidence/white (got ${old.status} ${old.headers.get("location")})`, "seo");
  const missing = await fetch(BASE + "/no-such-page");
  if (missing.status !== 404) f("/no-such-page", `unknown page returns ${missing.status}, should be 404`, "seo");
  const checkout = await (await fetch(BASE + "/checkout")).text();
  if (!/noindex/.test(checkout)) f("/checkout", "checkout should not be indexed by search engines", "seo");
}
await techChecks().catch((e) => add("server", "tech", "audit-step-failed", String(e.message).slice(0, 160)));

// Direct database access to prove what the browser flows really saved.
const db = process.env.DATABASE_URL ? (await import("postgres")).default(process.env.DATABASE_URL, { max: 1, onnotice: () => {} }) : null;
const PHONES = { mobile: "010 1234 5678", desktop: "011 1234 5678" };

const browser = await chromium.launch();
// The offer popup would cover every page: hide it in all flows, except the popup checks ({ popup: true }).
const newContext = browser.newContext.bind(browser);
browser.newContext = async ({ popup = false, ...o } = {}) => {
  const c = await newContext(o);
  if (!popup) await c.addInitScript(() => { try { sessionStorage.setItem("nuriya-sale-seen", "1"); } catch {} });
  return c;
};
for (const [vp, opts] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...opts, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  let where = "";
  page.on("console", (m) => m.type() === "error" && !(where === "not-found" && m.text().includes("404")) && add(vp, where, "console-error", m.text().slice(0, 160)));
  page.on("pageerror", (e) => add(vp, where, "page-error", e.message.slice(0, 160)));
  page.on("request", (r) => pending.set(r.url(), Date.now()));
  page.on("requestfinished", (r) => pending.delete(r.url()));
  page.on("requestfailed", (r) => pending.delete(r.url()));

  for (const [name, path] of PAGES) {
    where = name;
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await checks(page, vp, name);
    await firstScreenSharp(page, vp, name);
    await shot(page, `${vp}-${name}`);
    await photoCheck(page, vp, name);
    await page.screenshot({ path: `${OUT}/shots/${vp}-${name}-full.png`, fullPage: true });
  }

  // Dec 4 2026: home cards swipe through each colour's photos; position bars show while swiping, then fade.
  if (vp === "mobile") {
    where = "home-card-swipe";
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    if (await page.locator("dialog[open]").count()) await page.keyboard.press("Escape");
    const strip = page.locator(".pcg").first();
    await strip.scrollIntoViewIfNeeded();
    const slides = await strip.locator(".pcg-i").count();
    if (slides < 2) add(vp, where, "flow", `home card has ${slides} photo(s) to swipe`);
    await strip.dispatchEvent("touchstart");
    await strip.evaluate((el) => el.scrollTo({ left: el.clientWidth, behavior: "instant" }));
    await page.waitForTimeout(400);
    const bar = page.locator(".pcg-bar").first();
    if (!(await bar.evaluate((el) => el.classList.contains("on")))) add(vp, where, "flow", "position bars did not show while swiping");
    if ((await bar.locator("i.c").count()) !== 1) add(vp, where, "flow", "position bars do not mark the current photo");
    await page.waitForTimeout(2200);
    if (await bar.evaluate((el) => el.classList.contains("on"))) add(vp, where, "flow", "position bars did not fade after swiping stopped");
    const img2 = strip.locator(".pcg-i").nth(1).locator("img");
    if (!(await img2.count()) || !(await img2.evaluate((im) => im.complete && im.naturalWidth > 0))) add(vp, where, "flow", "second card photo did not load after swiping");
    await shot(page, "mobile-home-card-swipe");
  }

  // Dec 4 2026: "Shop now" scrolls to the products every time without "#shop" in the address, and a reload
  // after product → back → top opens at the top.
  if (vp === "mobile") {
    where = "shop-now-and-reload";
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    if (await page.locator("dialog[open]").count()) await page.keyboard.press("Escape");
    for (const round of [1, 2]) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.getByRole("link", { name: "Shop now" }).click();
      await page.waitForTimeout(1200);
      const top = await page.evaluate(() => document.getElementById("shop")?.getBoundingClientRect().top ?? 9999);
      if (Math.abs(top) > 120) add(vp, where, "flow", `"Shop now" tap ${round} did not bring the products into view`);
      if (page.url().includes("#")) add(vp, where, "flow", `"Shop now" wrote "${new URL(page.url()).hash}" into the address`);
    }
    await page.locator(".pc").first().click();
    await page.waitForURL(/quiet-confidence/);
    await page.waitForTimeout(800);
    await page.goBack();
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const y = await page.evaluate(() => Math.round(window.scrollY));
    if (y > 5) add(vp, where, "flow", `reload after product → back → top opened at ${y}px, not at the top`);
  }

  // Nov 22 2026: the thank-you page opens only for a real order; anything else lands on the home page.
  for (const fake of ["/checkout/done", "/checkout/done?o=NUR-ABCDEF&p=cod", "/checkout/done?o=hello"]) {
    where = "order-done-guard";
    await page.goto(BASE + fake, { waitUntil: "domcontentloaded" });
    if (new URL(page.url()).pathname !== "/") add(vp, where, "flow", `${fake} did not go to the home page (no order behind it)`);
  }

  // Header hides on scroll down and returns on scroll up
  await step(vp, "header-scroll", async () => {
    where = "header-scroll";
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(600);
    if ((await page.locator(".hdr").getAttribute("data-hidden")) !== "true") add(vp, where, "flow", "header did not hide when scrolling down");
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(600);
    if ((await page.locator(".hdr").getAttribute("data-hidden")) !== "false") add(vp, where, "flow", "header did not come back when scrolling up");
  });

  // Opening a page from far down the previous one must land at the very top
  await step(vp, "navigate-to-top", async () => {
    where = "navigate-to-top";
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.locator("#shop").scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(400);
    await page.locator(".pc").first().click();
    await page.waitForURL(/quiet-confidence/);
    await page.waitForTimeout(700);
    const y = await page.evaluate(() => window.scrollY);
    if (y > 1) add(vp, where, "flow", `product page opened ${Math.round(y)}px down instead of at the top`);
    if ((await page.locator(".hdr").getAttribute("data-hidden")) === "true") add(vp, where, "flow", "header hidden after opening a new page");
    await page.screenshot({ path: `${OUT}/shots/${vp}-navigate-to-top.png` });
  });

  // Interactions
  await step(vp, "menu-open", async () => {
    where = "menu-open";
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    if (vp === "mobile") {
      await page.getByRole("button", { name: "Open menu" }).click();
      await checks(page, vp, where);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/shots/${vp}-menu-open.png` });
      await page.keyboard.press("Escape");
    } else {
      for (const name of ["White", "Burgundy", "Size guide", "Instagram"])
        if (!(await page.locator(".hdr").getByRole("link", { name }).isVisible())) add(vp, where, "flow", `header link "${name}" not visible on desktop`);
    }
  });

  await step(vp, "photo-viewer", async () => {
    where = "photo-viewer";
    await page.goto(BASE + "/quiet-confidence/white", { waitUntil: "networkidle" });
    await page.locator(".gal-i").first().click();
    await page.waitForTimeout(500);
    if (!(await page.locator("dialog.dlg-full[open]").count())) add(vp, where, "flow", "tapping a photo did not open the full-screen viewer");
    await page.getByRole("button", { name: "Next photo" }).click();
    await page.waitForTimeout(700);
    const label = await page.locator("#viewer-title").textContent();
    if (!label?.startsWith("2 /")) add(vp, where, "flow", `next arrow did not move to photo 2 (shows "${label}")`);
    await checks(page, vp, where);
    await page.screenshot({ path: `${OUT}/shots/${vp}-photo-viewer.png` });
    await photoCheck(page, vp, where, { scroll: false, scope: "dialog[open]" });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    if (await page.locator("dialog[open]").count()) add(vp, where, "flow", "Escape did not close the photo viewer");
  });

  await step(vp, "no-size-preselected", async () => {
    where = "no-size-preselected";
    await page.goto(BASE + "/quiet-confidence/white", { waitUntil: "networkidle" });
    await page.locator("#size-group").getByRole("button", { name: "L/XL" }).click();
    await page.goto(BASE + "/quiet-confidence/burgundy", { waitUntil: "networkidle" });
    if (await page.locator('#size-group [aria-pressed="true"]').count()) add(vp, where, "flow", "a size was pre-selected when opening a product page");
  });

  await step(vp, "add-without-size", async () => {
    where = "add-without-size";
    await page.goto(BASE + "/quiet-confidence/white", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add to bag" }).click();
    if (!(await page.getByText("Choose a size first.").isVisible())) add(vp, where, "flow", "no message when adding without a size");
    await page.screenshot({ path: `${OUT}/shots/${vp}-add-without-size.png` });
  });

  await step(vp, "size-finder", async () => {
    where = "size-finder";
    await page.getByRole("button", { name: "Find my size" }).click();
    await checks(page, vp, where);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/shots/${vp}-size-finder.png` });
    await page.getByRole("button", { name: /^Select / }).click();
  });

  await step(vp, "bag-open", async () => {
    where = "bag-open";
    await page.getByRole("button", { name: "Add to bag" }).click();
    await page.waitForTimeout(1000);
    if (!(await page.locator("dialog[open]").count())) add(vp, where, "flow", "bag did not open after adding");
    await checks(page, vp, where);
    // Nov 20 2026: during an offer the bag shows the saving under the subtotal.
    if ((await page.locator("dialog[open] s.was").count()) && !(await page.locator("dialog[open]").getByText(/You save \d/).isVisible())) add(vp, where, "flow", "bag shows an offer price but no \"You save\" line");
    await page.screenshot({ path: `${OUT}/shots/${vp}-bag-open.png` });
    await photoCheck(page, vp, where, { scroll: false, scope: "dialog[open]" });
  });

  await step(vp, "bag-close", async () => {
    where = "bag-close";
    await page.getByRole("button", { name: "Close bag" }).click();
    await page.waitForTimeout(500);
    if (await page.locator("dialog[open]").count()) add(vp, where, "flow", "bag panel is still open after closing");
  });

  await step(vp, "returns-arabic", async () => {
    where = "returns-arabic";
    await page.goto(BASE + "/returns", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "العربية" }).click();
    if (!(await page.getByText("قبل الاستلام").isVisible())) add(vp, where, "flow", "Arabic policy did not show");
    const dir = await page.locator('[lang="ar"][dir="rtl"]').count();
    if (!dir) add(vp, where, "flow", "Arabic policy is not right-to-left");
    await checks(page, vp, where);
    await shot(page, `${vp}-returns-arabic`);
  });

  await step(vp, "checkout-errors", async () => {
    where = "checkout-errors";
    await page.goto(BASE + "/checkout", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Place order" }).click();
    await page.waitForTimeout(500);
    if (!(await page.getByText("Enter an Egyptian mobile number", { exact: false }).first().isVisible())) add(vp, where, "flow", "no phone error after submitting an empty form");
    const focused = await page.evaluate(() => document.activeElement?.id);
    if (focused !== "phone") add(vp, where, "flow", `focus should move to the first error (phone), it is on "${focused}"`);
    await checks(page, vp, where);
    await shot(page, `${vp}-checkout-errors`);
    await photoCheck(page, vp, "checkout-with-bag", { scroll: false });
  });

  await step(vp, "checkout-filled", async () => {
    where = "checkout-filled";
    await page.getByLabel("Mobile number", { exact: true }).fill(PHONES[vp]);
    await page.getByLabel("Full name").fill("Nour Ahmed");
    await page.getByLabel("Governorate").selectOption("alexandria");
    await page.getByLabel("Address").fill("12 El Horreya Rd, building 4, floor 3");
    if (await page.locator(".f-err").count()) add(vp, where, "flow", "errors still showing after every field was fixed");
    if (!(await page.evaluate(() => document.body.innerText.includes("1,090 EGP")))) add(vp, where, "flow", "total did not update to 1,090 EGP for Alexandria");
    await shot(page, `${vp}-checkout-filled`);
    // Double tap: the form is submitted twice in a row. Exactly one order must be saved.
    await page.evaluate(() => {
      const form = document.querySelector(".co form");
      form.requestSubmit();
      form.requestSubmit();
    });
    await page.waitForURL(/\/checkout\/done/, { timeout: 15000 }).catch(() => add(vp, where, "flow", "placing a valid order did not reach the confirmation page"));
    where = "order-placed";
    await page.waitForLoadState("networkidle");
    // A page that keeps re-rendering burns the phone's battery and blocks taps. Count DOM changes for 1 s.
    const mutations = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0;
          const mo = new MutationObserver((list) => (n += list.length));
          mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
          setTimeout(() => (mo.disconnect(), resolve(n)), 1000);
        }),
    );
    if (mutations > 50) add(vp, where, "render-loop", `thank-you page changed ${mutations} times in 1 s while idle`);
    await page.waitForFunction(() => document.title.length > 0, null, { timeout: 5000 }).catch(() => {});
    await checks(page, vp, where);
    await shot(page, `${vp}-order-placed`);
  });

  let orderNo = null;
  await step(vp, "order-saved", async () => {
    where = "order-saved";
    orderNo = new URL(page.url()).searchParams.get("o");
    await photoCheck(page, vp, "thank-you");
    if (!orderNo || !(await page.locator(".ok-no strong").getByText(orderNo, { exact: true }).isVisible())) add(vp, where, "flow", "confirmation page does not show the order number");
    if (!(await page.getByText("Order placed successfully").isVisible())) add(vp, where, "flow", "confirmation page does not say the order was placed");
    const shown = await page.evaluate(() => document.body.innerText);
    for (const [what, text] of [["greeting", "Thank you, Nour."], ["total", "1,090 EGP"], ["area", "Alexandria"], ["next steps", "What happens next"], ["phone", PHONES[vp]]]) {
      if (!shown.includes(text)) add(vp, where, "flow", `confirmation page does not show the ${what} ("${text}")`);
    }
    // Khaled, Nov 20 2026: customers never see WhatsApp on the site (shop e-mails and reports keep it).
    if (/whatsapp/i.test(shown)) add(vp, where, "flow", "confirmation page mentions WhatsApp");
    // Nov 20 2026: placing the order is final; the shop only contacts customers if something needs attention.
    if (/we.ll (confirm|contact you to)/i.test(shown)) add(vp, where, "flow", "confirmation page promises a confirmation contact");
    if (!db) return;
    const phone = PHONES[vp].replace(/\s/g, "");
    const rows = await db`SELECT number, status, total_piasters FROM orders WHERE customer_phone = ${phone}`;
    if (rows.length !== 1) add(vp, where, "order-safety", `expected exactly 1 saved order after a double tap, found ${rows.length}`);
    const o = rows[0];
    if (o && o.number !== orderNo) add(vp, where, "order-safety", `confirmation shows ${orderNo} but the database saved ${o.number}`);
    if (o && o.status !== "CONFIRMATION_NEEDED") add(vp, where, "order-safety", `COD order saved as ${o.status}, expected CONFIRMATION_NEEDED`);
    if (o && o.total_piasters !== 109000) add(vp, where, "order-safety", `saved total ${o.total_piasters} piasters, expected 109000 (1,090 EGP)`);
    const items = o ? await db`SELECT count(*)::int AS n FROM order_items i JOIN orders x ON x.id = i.order_id WHERE x.number = ${o.number}` : [{ n: 0 }];
    if (items[0].n < 1) add(vp, where, "order-safety", "order saved without its items");
  });

  await ctx.close();
}
// Slow internet: hold every photo back 4 s and photograph the loading state (what a weak 4G connection
// shows), then let photos arrive and check none stays invisible.
await (async () => {
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.route("**/img/**", async (route) => {
    await new Promise((r) => setTimeout(r, 4000));
    await route.continue().catch(() => {});
  });
  for (const [name, path, scroll] of [["home", "/", 0], ["home-cards", "/", 760], ["product", "/quiet-confidence/white", 0]]) {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
    if (scroll) await page.evaluate((y) => window.scrollTo(0, y), scroll);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/shots/loading-${name}.png` });
  }
  await page.unroute("**/img/**");
  // Swipe through every gallery photo like a customer: each one must actually load (no blank grey frames).
  for (const path of ["/quiet-confidence/white", "/quiet-confidence/burgundy"]) {
    await page.goto(BASE + path, { waitUntil: "load" });
    const n = await page.locator(".gal-i").count();
    for (let i = 0; i < n; i++) {
      await page.locator(".gal-i").nth(i).scrollIntoViewIfNeeded();
      await page.evaluate((k) => document.querySelector(".gal").scrollTo({ left: k * window.innerWidth }), i);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(1500);
    const blank = await page.evaluate(() => [...document.querySelectorAll(".gal-i img")].filter((im) => !(im.complete && im.naturalWidth > 0)).length);
    if (blank) add("mobile", "gallery", "flow", `${path}: ${blank} gallery photo(s) never loaded after swiping through`);
    await page.screenshot({ path: `${OUT}/shots/gallery-last-${path.split("/").pop()}.png` });
  }
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(3500);
  await photoCheck(page, "mobile", "home-after-slow-load");
  await page.screenshot({ path: `${OUT}/shots/mobile-home-scrolled.png`, fullPage: true });
  await ctx.close();
})().catch((e) => add("mobile", "loading", "audit-step-failed", String(e.message).slice(0, 160)));
await saleCheck(browser).catch((e) => add("mobile", "sale", "audit-step-failed", String(e.message).slice(0, 160)));
await lowStockCheck(browser).catch((e) => add("mobile", "low-stock", "audit-step-failed", String(e.message).slice(0, 160)));
await offerCheck(browser).catch((e) => add("mobile", "offer", "audit-step-failed", String(e.message).slice(0, 160)));
await refreshCheck(browser).catch((e) => add("mobile", "refresh", "audit-step-failed", String(e.message).slice(0, 160)));
await browser.close();
await db?.end();

const byKind = {};
for (const f of findings) (byKind[f.kind] ??= []).push(f);
let md = `# UI/UX audit\n\n${new Date().toISOString()} · ${findings.length} findings\n\n`;
const photoTotal = photos.reduce((n, p) => n + p.checked, 0);
const photoBad = photos.reduce((n, p) => n + p.bad, 0);
md += `## Photos: ${photoTotal} checked on ${photos.length} screens, ${photoBad} not loaded\n`;
md += photos.map((p) => `- [${p.vp}] ${p.where}: ${p.checked} photos${p.bad ? `, ${p.bad} NOT LOADED` : ", all loaded"}`).join("\n") + "\n\n";
for (const [kind, list] of Object.entries(byKind)) {
  md += `## ${kind} (${list.length})\n`;
  for (const f of list) md += `- [${f.vp}] ${f.where}: ${f.detail}\n`;
  md += "\n";
}
await fs.writeFile(`${OUT}/report.md`, md);
await fs.writeFile(`${OUT}/report.json`, JSON.stringify(findings, null, 2));
console.log(md);
