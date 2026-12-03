import { describe, expect, it } from "vitest";
import { DEFAULT_FLAT_RATE_CENTS, defaultShippingSettings, FLAT_RATE_ID, isValidFlatRate } from "@/config/shipping";
import { quoteShipping } from "./quote";

const items = [{ quantity: 2 }];

describe("quoteShipping (flat rate)", () => {
  it("offers the flat rate of the settings, whatever the cart", () => {
    expect(DEFAULT_FLAT_RATE_CENTS).toBe(350);
    expect(quoteShipping({ country: "FR", items }, defaultShippingSettings)).toEqual({
      available: true,
      options: [{ rateId: FLAT_RATE_ID, label: "Livraison La Poste", priceCents: 350 }],
    });
    const big = Array.from({ length: 20 }, () => ({ quantity: 5 }));
    expect(quoteShipping({ country: "FR", items: big }, defaultShippingSettings)).toEqual(quoteShipping({ country: "FR", items }, defaultShippingSettings));
  });

  it("uses the amount saved by the admin", () => {
    const r = quoteShipping({ country: "FR", items }, { ...defaultShippingSettings, flatRateCents: 490 });
    expect(r.available && r.options[0].priceCents).toBe(490);
  });

  it("refuses an unknown or closed zone and an empty cart", () => {
    expect(quoteShipping({ country: "DE", items }, defaultShippingSettings)).toEqual({ available: false, reason: "zone_unknown" });
    expect(quoteShipping({ country: "BE", items }, defaultShippingSettings)).toEqual({ available: false, reason: "zone_disabled" });
    expect(quoteShipping({ country: "FR", items: [{ quantity: 0 }] }, defaultShippingSettings)).toEqual({ available: false, reason: "empty_cart" });
  });
});

describe("isValidFlatRate", () => {
  it("accepts whole cents above 0, up to 100 €", () => {
    expect(isValidFlatRate(350)).toBe(true);
    expect(isValidFlatRate(10_000)).toBe(true);
    for (const bad of [0, -1, 3.5, 10_001, "350", null, undefined, Number.NaN]) expect(isValidFlatRate(bad)).toBe(false);
  });
});
