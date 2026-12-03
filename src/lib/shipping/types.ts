/** Packaging of orders placed before the flat rate (kept on those orders only). */
export type EnvelopeType = "standard" | "cardboard" | "bubble";

/** Service of orders placed before the flat rate: "letter" = no tracking, "tracked" = tracking number. */
export type ShippingService = "letter" | "tracked";

export type ShippingZone = {
  /** ISO 3166-1 alpha-2 country code. */
  code: string;
  name: string;
  /** Only open zones can be delivered (fixed list in config/shipping.ts). */
  enabled: boolean;
};

/**
 * Shipping settings: one flat rate per order, the same whatever the cart,
 * edited from Admin → Expédition. There is no free-shipping threshold.
 */
export type ShippingSettings = {
  zones: ShippingZone[];
  /** Flat shipping price of one order, in cents. */
  flatRateCents: number;
};

export type ShippingOption = {
  rateId: string;
  label: string;
  priceCents: number;
};

export type ShippingQuote =
  | { available: true; options: ShippingOption[] }
  | { available: false; reason: "zone_unknown" | "zone_disabled" | "empty_cart" };
