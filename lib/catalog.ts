// Product data. This is the SEED for the database (scripts/db-seed.ts) and the fallback when no database is connected.
// The storefront reads the catalog through lib/store.ts, never from PRODUCT directly.
// Money is always integer piasters (1 EGP = 100 piasters).

export type ColorId = "cream" | "burgundy";
export type SizeId = "S/M" | "L/XL";

export const COLORS: readonly ColorId[] = ["cream", "burgundy"];

/** Customer-facing address of each colour. The internal id "cream" stays (stock, SKUs, saved bags);
 * customers see and link to "white" (Khaled, Oct 7 2026). /quiet-confidence/cream redirects. */
export const COLOR_SLUG: Record<ColorId, string> = { cream: "white", burgundy: "burgundy" };
export const productPath = (c: ColorId) => `/quiet-confidence/${COLOR_SLUG[c]}`;
export function colorFromSlug(slug: string): ColorId | null {
  return COLORS.find((c) => COLOR_SLUG[c] === slug) ?? null;
}
export const SIZES: readonly SizeId[] = ["S/M", "L/XL"];

export type ProductImage = { src: string; alt: string; width: number; height: number };

export type Colorway = {
  id: ColorId;
  name: string;
  swatch: string;
  detail: string;
  images: readonly ProductImage[];
};

export const PRODUCT = {
  slug: "quiet-confidence",
  name: "Quiet Confidence",
  type: "Quarter-zip",
  pricePiasters: 100_000,
  /** Launch offer (Khaled, Oct 7 2026): the old price, shown struck through. null = no offer. */
  compareAtPiasters: 120_000 as number | null,
  summary:
    "A soft oversized quarter-zip with a contrast collar, a silver ring-pull zip and our signature embroidery.",
  details: [
    "Embroidered “QUIET CONFIDENCE” across the chest, with the Nuriya script above it.",
    "“do what you love, love what you do” stitched on the left sleeve, near the cuff.",
    "Pointed contrast collar, quarter-zip with silver teeth and a round ring pull, dropped shoulders, ribbed cuffs, curved hem.",
  ],
  /**
   * The model in the photos. null since the new photos (Dec 4 2026): different models, height/weight/size not given yet,
   * so no line is shown rather than a wrong one. TODO(khaled): each model's height, weight and size worn.
   */
  model: null as { heightCm: number; weightKg: number; wears: SizeId } | null,
  /** Material (Khaled, Nov 20 2026). TODO(khaled): care instructions. */
  fabric: "Melton fabric on the outside, lined inside with a soft toweling material for warmth and comfort." as string | null,
  sizeChart: [
    { size: "S/M" as SizeId, shoulderCm: 56, chestCm: 112, lengthCm: 64, weightKg: [45, 65] as const },
    { size: "L/XL" as SizeId, shoulderCm: 60, chestCm: 120, lengthCm: 67, weightKg: [66, 80] as const },
  ],
  colors: {
    cream: {
      id: "cream",
      name: "White",
      swatch: "#FFFFFF",
      detail: "White body, burgundy collar and burgundy embroidery.",
      images: [
        { src: "/images/white-flat.jpg", alt: "White quarter-zip laid flat: burgundy collar, ring-pull zip and burgundy QUIET CONFIDENCE embroidery", width: 1600, height: 2000 },
        { src: "/images/white-front.jpg", alt: "Girl in the white Quiet Confidence quarter-zip with a burgundy collar, black leggings and a burgundy cap", width: 1600, height: 2000 },
        { src: "/images/white-back.jpg", alt: "Back of the white quarter-zip: burgundy collar and curved hem", width: 1600, height: 2000 },
        { src: "/images/white-cuff.jpg", alt: "White cuff embroidered in burgundy: do what you love, love what you do", width: 1444, height: 1805 },
      ],
    },
    burgundy: {
      id: "burgundy",
      name: "Burgundy",
      swatch: "#7A2B3C",
      detail: "Burgundy body, white collar and white embroidery.",
      images: [
        { src: "/images/burgundy-flat.jpg", alt: "Burgundy quarter-zip laid flat: white collar, ring-pull zip and white QUIET CONFIDENCE embroidery", width: 1600, height: 2000 },
        { src: "/images/burgundy-front.jpg", alt: "Girl in the burgundy Quiet Confidence quarter-zip with a white collar and wide-leg jeans", width: 1600, height: 2000 },
        { src: "/images/burgundy-back.jpg", alt: "Back of the burgundy quarter-zip: white collar and curved hem", width: 1600, height: 2000 },
        { src: "/images/burgundy-detail.jpg", alt: "Close-up of the burgundy quarter-zip: white collar, ring-pull zip and white sleeve embroidery", width: 1245, height: 1556 },
      ],
    },
  } satisfies Record<ColorId, Colorway>,
} as const;

export function isColor(value: unknown): value is ColorId {
  return typeof value === "string" && (COLORS as readonly string[]).includes(value);
}

export function isSize(value: unknown): value is SizeId {
  return typeof value === "string" && (SIZES as readonly string[]).includes(value);
}

/** Recommended size for a body weight, from the brand size guide. */
export function sizeForWeight(kg: number): { size: SizeId; note: string } {
  if (kg <= 65) return { size: "S/M", note: "Relaxed and oversized, as designed." };
  if (kg <= 80) return { size: "L/XL", note: "Relaxed and oversized, as designed." };
  return { size: "L/XL", note: "It may fit closer than oversized. Message us on Instagram and we will help." };
}

// ---------- Catalog as the storefront sees it (from the database, or from PRODUCT above as fallback) ----------

/** `left` is set only when 1–5 pieces remain (Khaled, Nov 22 2026), so larger stock counts never leave the server. */
export type SizeOption = { size: SizeId; available: boolean; pricePiasters: number; left?: number };

/** "Only X left" shows on a size from this many pieces down (Khaled, Nov 22 2026). */
export const LOW_STOCK = 5;
/** Pieces to show as "Only X left", or undefined when there is plenty, it is sold out, or stock isn't counted. */
export function lowStockLeft(tracked: boolean, onHand: number, reserved: number): number | undefined {
  const left = onHand - reserved;
  return tracked && left > 0 && left <= LOW_STOCK ? left : undefined;
}
export type ColorwayData = Colorway & { sizes: readonly SizeOption[] };
export type SizeChartRow = { size: SizeId; shoulderCm: number; chestCm: number; lengthCm: number; weightKg: readonly [number, number] };
/** When the sale ends, and the prices that apply from that moment (so pages switch on time without a reload). */
export type SaleInfo = { endsAt: string; after: { pricePiasters: number; compareAtPiasters: number | null } };

export type CatalogData = {
  slug: string;
  name: string;
  type: string;
  summary: string;
  details: readonly string[];
  fabric: string | null;
  pricePiasters: number;
  /** Old price shown struck through during an offer (display only; checkout charges pricePiasters). */
  compareAtPiasters: number | null;
  /** A timed sale running right now (prices above are already the sale prices), or null. */
  sale: SaleInfo | null;
  /**
   * Launch offer counted in pieces: how many pieces are still left at the offer price (pricePiasters) for
   * everyone; after that each piece costs compareAtPiasters. null = no piece limit. Display only: the
   * server recounts inside the order transaction.
   */
  offerPiecesLeft?: number | null;
  /**
   * When offer pieces start being counted (ISO time), or null = already counting. Before it the offer price
   * has no piece limit (Khaled, Oct 25 2026: keep 1,000 while the ad runs, then the first N pieces).
   */
  offerCountsFrom?: string | null;
  sizeChart: readonly SizeChartRow[];
  colorOrder: readonly ColorId[];
  colors: Record<ColorId, ColorwayData>;
};

/** The built-in product data, every size available. Used until the database is connected, and by tests. */
export function staticCatalog(): CatalogData {
  const colorway = (id: ColorId): ColorwayData => ({
    ...PRODUCT.colors[id],
    sizes: SIZES.map((size) => ({ size, available: true, pricePiasters: PRODUCT.pricePiasters })),
  });
  return {
    slug: PRODUCT.slug,
    name: PRODUCT.name,
    type: PRODUCT.type,
    summary: PRODUCT.summary,
    details: PRODUCT.details,
    fabric: PRODUCT.fabric,
    pricePiasters: PRODUCT.pricePiasters,
    compareAtPiasters: PRODUCT.compareAtPiasters,
    sale: null,
    offerPiecesLeft: null,
    sizeChart: PRODUCT.sizeChart,
    colorOrder: COLORS,
    colors: { cream: colorway("cream"), burgundy: colorway("burgundy") },
  };
}

/** The catalog as it is once the sale has ended (display only; the server always prices from the database). */
export function afterSale(c: CatalogData): CatalogData {
  if (!c.sale) return c;
  const { pricePiasters, compareAtPiasters } = c.sale.after;
  const colors = { ...c.colors };
  for (const id of c.colorOrder)
    colors[id] = { ...colors[id], sizes: colors[id].sizes.map((s) => ({ ...s, pricePiasters: s.pricePiasters === c.pricePiasters ? pricePiasters : s.pricePiasters })) };
  return { ...c, pricePiasters, compareAtPiasters, sale: null, colors };
}

/** Whole-percent saving, e.g. 120000 → 90000 is 25. */
export const percentOff = (now: number, was: number | null) => (was && was > now ? Math.round((1 - now / was) * 100) : 0);

/** Price of one colour/size, or null when it cannot be sold (sold out, inactive or unknown). */
export function priceFor(catalog: CatalogData, color: ColorId, size: SizeId): number | null {
  const option = catalog.colors[color]?.sizes.find((s) => s.size === size);
  return option && option.available ? option.pricePiasters : null;
}

export type PricedPiece = { color: ColorId; size: SizeId; qty: number; unitPiasters: number };

/**
 * Prices a bag, splitting a line when the launch offer runs out inside it: the first pieces (in bag order) take
 * the offer price while offer pieces are left, the rest pay the full price. Example with 2 left and 3 in the bag:
 * 2 × 1,000 + 1 × 1,200. During a timed sale there is no split (sale pieces don't use up the offer).
 * Returns null if any line can't be sold. The same rule runs again in the database at checkout (lib/orders.ts).
 */
export function priceBag(catalog: CatalogData, lines: readonly { color: ColorId; size: SizeId; qty: number }[], now = Date.now()): PricedPiece[] | null {
  const full = catalog.compareAtPiasters;
  const counting = !catalog.offerCountsFrom || Date.parse(catalog.offerCountsFrom) <= now;
  const limited = !catalog.sale && full != null && catalog.offerPiecesLeft != null && counting;
  let left = limited ? Math.max(0, catalog.offerPiecesLeft!) : Infinity;
  const out: PricedPiece[] = [];
  for (const l of lines) {
    const unit = priceFor(catalog, l.color, l.size);
    if (unit === null) return null;
    if (!limited || unit !== catalog.pricePiasters) {
      out.push({ ...l, unitPiasters: unit });
      continue;
    }
    const atOffer = Math.min(left, l.qty);
    if (atOffer > 0) out.push({ color: l.color, size: l.size, qty: atOffer, unitPiasters: unit });
    if (l.qty - atOffer > 0) out.push({ color: l.color, size: l.size, qty: l.qty - atOffer, unitPiasters: full! });
    left -= atOffer;
  }
  return out;
}
