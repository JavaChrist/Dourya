import type { ShippingSettings } from "@/lib/shipping/types";

/**
 * Shipping: one flat rate per order, whatever its content. The amount is
 * edited from Admin → Expédition (settings/shipping, field flatRateCents);
 * until it is saved, the default below applies. No free-shipping threshold.
 *
 * Deliveries: metropolitan France (Corsica included). The other zones are
 * listed but closed; they cannot be opened from the admin.
 */
export const DEFAULT_FLAT_RATE_CENTS = 350;

/** Highest flat rate the admin may save (100 €), a guard against a typo. */
export const MAX_FLAT_RATE_CENTS = 10_000;

/** rateId stored on orders paid with the flat rate. */
export const FLAT_RATE_ID = "flat";

/** Customer-facing label of the flat rate. */
export const FLAT_RATE_LABEL = "Livraison La Poste";

export const defaultShippingSettings: ShippingSettings = {
  zones: [
    { code: "FR", name: "France", enabled: true },
    { code: "BE", name: "Belgique", enabled: false },
    { code: "LU", name: "Luxembourg", enabled: false },
    { code: "CH", name: "Suisse", enabled: false },
    { code: "CA", name: "Canada", enabled: false },
  ],
  flatRateCents: DEFAULT_FLAT_RATE_CENTS,
};

/** A flat rate the shop may charge: whole cents, more than 0, at most MAX_FLAT_RATE_CENTS. */
export function isValidFlatRate(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_FLAT_RATE_CENTS;
}
