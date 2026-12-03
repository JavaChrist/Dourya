import { describe, expect, it } from "vitest";
import { centsToEuros, eurosToCents, parseShippingForm } from "./form";

function formOf(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [name, value] of Object.entries(fields)) f.append(name, value);
  return f;
}

describe("eurosToCents", () => {
  it("reads comma and dot decimals", () => {
    expect(eurosToCents("4,50")).toBe(450);
    expect(eurosToCents("4.5")).toBe(450);
    expect(eurosToCents("12")).toBe(1200);
    expect(eurosToCents("0")).toBe(0);
  });
  it("refuses what is not a price", () => {
    for (const bad of ["", "-1", "4,505", "abc", "1e3", "4,", "99999,99"]) expect(eurosToCents(bad)).toBeNull();
  });
  it("round-trips with centsToEuros", () => {
    expect(centsToEuros(450)).toBe("4,50");
    expect(centsToEuros(5)).toBe("0,05");
    expect(eurosToCents(centsToEuros(1299))).toBe(1299);
  });
});

describe("parseShippingForm", () => {
  it("reads the flat rate in euros", () => {
    expect(parseShippingForm(formOf({ flatRate: "3,50" }))).toEqual({ ok: true, value: { flatRateCents: 350 } });
    expect(parseShippingForm(formOf({ flatRate: " 4.9 " }))).toEqual({ ok: true, value: { flatRateCents: 490 } });
  });

  it("refuses a missing, zero, invalid or too high amount, with a French message", () => {
    for (const bad of [undefined, "", "0", "0,00", "-1", "3,505", "abc", "100,01"]) {
      const r = parseShippingForm(formOf(bad === undefined ? {} : { flatRate: bad }));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.flatRate).toMatch(/euros/);
    }
    expect(parseShippingForm(formOf({ flatRate: "100" }))).toEqual({ ok: true, value: { flatRateCents: 10_000 } });
  });

  it("ignores the former grid fields", () => {
    expect(parseShippingForm(formOf({ flatRate: "3,50", freeShippingThreshold: "50", rateKey: "rate-a", "zone.BE": "on" }))).toEqual({
      ok: true,
      value: { flatRateCents: 350 },
    });
  });
});
