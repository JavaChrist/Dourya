import { describe, expect, it } from "vitest";
import { customerStatusLabel, lineTitle, toCustomerOrder } from "./order-view";

// Shape of a stored order (OrderRecord), fictitious values.
const stored = (over: Record<string, unknown> = {}) => ({
  customerUid: "uid_test",
  email: "client@example.test",
  paymentStatus: "paid",
  fulfilmentStatus: "preparing",
  shippingCents: 350,
  totalCents: 545,
  shippingAddress: { fullName: "Client Test", line1: "1 rue Test", postalCode: "75000", city: "Paris", country: "FR" },
  lines: [
    {
      productId: "p1",
      variantId: "modele-1",
      sku: "TEST-1",
      productName: "Blindbox Chaton mystère",
      variantName: "Modèle 1",
      unitPriceCents: 195,
      quantity: 1,
      lineTotalCents: 195,
      stockMode: "stocked",
    },
  ],
  ...over,
});

describe("order shown in the customer area", () => {
  it("names the product and its variant, as the admin does", () => {
    const o = toCustomerOrder("o1", stored(), "2026-12-03T17:39:49.470Z");
    expect(o.lines).toEqual([{ productName: "Blindbox Chaton mystère", variantName: "Modèle 1", quantity: 1, totalCents: 195, personalisation: null }]);
    expect(lineTitle(o.lines[0])).toBe("Blindbox Chaton mystère (Modèle 1)");
  });

  it("shows the personalisation text and counts its surcharge in the line total", () => {
    const line = { ...stored().lines[0], unitPriceCents: 300, quantity: 2, lineTotalCents: 800, personalisation: { label: "Prénom", text: "Léa", surchargeCents: 100 } };
    const [l] = toCustomerOrder("o1", stored({ lines: [line] }), null).lines;
    expect(l.personalisation).toEqual({ label: "Prénom", text: "Léa" });
    expect(l.totalCents).toBe(800);
  });

  it("a product without variant name shows the product name alone", () => {
    const line = { ...stored().lines[0], variantName: "" };
    expect(lineTitle(toCustomerOrder("o1", stored({ lines: [line] }), null).lines[0])).toBe("Blindbox Chaton mystère");
  });

  it("status: refund and failure win, a paid order shows the parcel's progress", () => {
    expect(customerStatusLabel("refunded", "preparing")).toBe("Remboursée");
    expect(customerStatusLabel("partially_refunded", "shipped")).toBe("Remboursée en partie");
    expect(customerStatusLabel("paid", "to_produce")).toBe("En préparation");
    expect(customerStatusLabel("paid", "shipped")).toBe("Expédiée");
    expect(customerStatusLabel("paid", null)).toBe("Payée");
    expect(customerStatusLabel("awaiting_payment", null)).toBe("En attente de paiement");
    expect(customerStatusLabel(undefined, undefined)).toBe("En cours de traitement");
  });

  it("the refunded test order reads « Remboursée » with its product line", () => {
    const o = toCustomerOrder("o1", stored({ paymentStatus: "refunded" }), null);
    expect(o.statusLabel).toBe("Remboursée");
    expect(o.lines[0].productName).toBe("Blindbox Chaton mystère");
  });
});
