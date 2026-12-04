"use client";

import { formatEgp } from "@/lib/money";
import { useStore } from "./StoreProvider";
import { useCountdown } from "./useCountdown";

// Own file (Dec 4 2026) so the product page does not pull in the whole offer popup.
/** One quiet line under the product price while a sale runs: what it is and how long is left. */
export function SaleNote() {
  const { catalog } = useStore();
  const left = useCountdown(catalog.sale?.endsAt, Boolean(catalog.sale));
  if (!catalog.sale) return null;
  return (
    <p className="sale-note">
      Black Friday · Save {formatEgp((catalog.compareAtPiasters ?? catalog.pricePiasters) - catalog.pricePiasters)} · ends in{" "}
      <span className="sale-t">{left ? left.text : " "}</span>
    </p>
  );
}
