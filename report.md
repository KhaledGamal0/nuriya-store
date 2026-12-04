# UI/UX audit

2026-12-04T18:47:35.078Z · 0 findings

## Photos: 46 checked on 23 screens, 0 not loaded
- [mobile] home: 4 photos, all loaded
- [mobile] product-white: 5 photos, all loaded
- [mobile] product-burgundy: 5 photos, all loaded
- [mobile] size-guide: 0 photos, all loaded
- [mobile] returns: 0 photos, all loaded
- [mobile] checkout-empty: 0 photos, all loaded
- [mobile] not-found: 0 photos, all loaded
- [mobile] photo-viewer: 4 photos, all loaded
- [mobile] bag-open: 1 photos, all loaded
- [mobile] checkout-with-bag: 1 photos, all loaded
- [mobile] thank-you: 1 photos, all loaded
- [desktop] home: 4 photos, all loaded
- [desktop] product-white: 5 photos, all loaded
- [desktop] product-burgundy: 5 photos, all loaded
- [desktop] size-guide: 0 photos, all loaded
- [desktop] returns: 0 photos, all loaded
- [desktop] checkout-empty: 0 photos, all loaded
- [desktop] not-found: 0 photos, all loaded
- [desktop] photo-viewer: 4 photos, all loaded
- [desktop] bag-open: 1 photos, all loaded
- [desktop] checkout-with-bag: 1 photos, all loaded
- [desktop] thank-you: 1 photos, all loaded
- [mobile] home-after-slow-load: 4 photos, all loaded


## lighthouse (1)
- [mobile] /: LCP 2.26s (budget 2.0s)

# Lighthouse (mobile, simulated 4G, median of 3 runs)

| Page | Perf | A11y | Best pr. | SEO | LCP | CLS | TBT | JS |
|---|---|---|---|---|---|---|---|---|
| / | 98 | 100 | 100 | 100 | 2.26s | 0.000 | 87ms | 172 KB |
| /quiet-confidence/white | 100 | 100 | 100 | 100 | 1.28s | 0.000 | 51ms | 172 KB |
| /quiet-confidence/burgundy | 100 | 100 | 100 | 100 | 1.43s | 0.000 | 91ms | 172 KB |
| /checkout | 100 | 100 | 100 | 63 | 0.94s | 0.000 | 61ms | 178 KB |
| /returns | 100 | 100 | 100 | 100 | 0.94s | 0.000 | 68ms | 169 KB |



### Details
- /: LCP element:  | phases: Time to first byte 9ms, Resource load delay 47ms, Resource load duration 15ms, Element render delay 47ms | render-blocking: none | biggest scripts: 00vh43f6_i_oy.js 72KB, 0gy1dczh8t-w0.js 45KB, 08_m-deq7vupm.js 15KB, 0qni14b28_tyt.js 13KB, 1d-3ziz_810o8.js 10KB | fonts: 9KB + 16KB + 9KB | first image: 65KB
- /quiet-confidence/white: LCP element:  | phases: Time to first byte 8ms, Resource load delay 38ms, Resource load duration 5ms, Element render delay 56ms | render-blocking: none | biggest scripts: 00vh43f6_i_oy.js 72KB, 0gy1dczh8t-w0.js 45KB, 08_m-deq7vupm.js 15KB, 0qni14b28_tyt.js 13KB, 1d-3ziz_810o8.js 10KB | fonts: 9KB + 16KB + 9KB | first image: 13KB
- /quiet-confidence/burgundy: LCP element:  | phases: Time to first byte 8ms, Resource load delay 54ms, Resource load duration 5ms, Element render delay 62ms | render-blocking: none | biggest scripts: 00vh43f6_i_oy.js 72KB, 0gy1dczh8t-w0.js 45KB, 08_m-deq7vupm.js 15KB, 0qni14b28_tyt.js 13KB, 1d-3ziz_810o8.js 10KB | fonts: 9KB + 16KB + 9KB | first image: 17KB
- /checkout: LCP element:  | phases: Time to first byte 10ms, Element render delay 95ms | render-blocking: none | biggest scripts: 00vh43f6_i_oy.js 72KB, 0gy1dczh8t-w0.js 45KB, 08_m-deq7vupm.js 15KB, 0qni14b28_tyt.js 13KB, 1d-3ziz_810o8.js 10KB | fonts: 9KB + 16KB + 9KB | first image: -
- /returns: LCP element:  | phases: Time to first byte 8ms, Element render delay 102ms | render-blocking: none | biggest scripts: 00vh43f6_i_oy.js 72KB, 0gy1dczh8t-w0.js 45KB, 08_m-deq7vupm.js 15KB, 0qni14b28_tyt.js 13KB, 1d-3ziz_810o8.js 10KB | fonts: 9KB + 16KB + 9KB + 36KB | first image: -

## Stress and chaos (0 findings)
- All scenarios behaved correctly and the books balance.

| Measure | Result |
|---|---|
| page load: requests / errors | 2400 / 0 |
| page load: throughput | 364 req/s |
| page load: p50 / p95 / max | 139 / 183 / 378 ms |
| page load (time) | 6.6 s |
| crowd: all 30 answered in | 1.9 s |
| crowd: thank-you pages / sold-out messages | 10 / 20 |
| crowd: 30 buyers, 10 pieces (time) | 9.4 s |
| internet drops while ordering (time) | 1.9 s |
| order saved but the answer is lost (time) | 3.8 s |
| tampered bag (time) | 1.5 s |
| Arabic numerals and Arabic text (time) | 1.5 s |
| bot fills the hidden field (time) | 1.5 s |
| spam device: results | 30 orders, then limited |
| one device spamming orders (time) | 42.1 s |
| small 320 px phone (time) | 2.9 s |
| slow 3G: product page → thank-you page | 12.4 s |
| slow 3G, full purchase (time) | 12.4 s |
| refresh secret brute force (time) | 0.1 s |
| stress orders saved (all scenarios) | 45 |

## Database-down drill (0 findings)
- Shop pages stayed up, health reported the outage, checkout refused safely.
