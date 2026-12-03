import { FLAT_RATE_ID, FLAT_RATE_LABEL } from "@/config/shipping";
import type { ShippingQuote, ShippingSettings } from "./types";

/** One cart line as seen by shipping: only the quantity matters with a flat rate. */
export type ParcelItem = { quantity: number };

/**
 * Shipping for a cart, computed on the server only: one option, the flat
 * rate of the settings, for any non-empty cart sent to an open zone.
 */
export function quoteShipping(input: { country: string; items: ParcelItem[] }, settings: ShippingSettings): ShippingQuote {
  const zone = settings.zones.find((z) => z.code === input.country);
  if (!zone) return { available: false, reason: "zone_unknown" };
  if (!zone.enabled) return { available: false, reason: "zone_disabled" };
  if (!input.items.some((i) => i.quantity > 0)) return { available: false, reason: "empty_cart" };
  return { available: true, options: [{ rateId: FLAT_RATE_ID, label: FLAT_RATE_LABEL, priceCents: settings.flatRateCents }] };
}
