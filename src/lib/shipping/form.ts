import { isValidFlatRate, MAX_FLAT_RATE_CENTS } from "@/config/shipping";
import type { FieldErrors } from "@/lib/account/validation";

/**
 * Reads the Admin → Expédition form: one field, flatRate, the shipping price
 * of an order in euros ("3,50"). A missing or invalid value is an error in
 * French; nothing is guessed.
 */

/** "4,50" or "4.50" → 450. null when not a price (max 2 decimals, max 10 000 €). */
export function eurosToCents(input: string): number | null {
  const m = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents <= 1_000_000 ? cents : null;
}

/** 450 → "4,50", for the form. */
export function centsToEuros(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

export type ShippingFormResult = { ok: true; value: { flatRateCents: number } } | { ok: false; errors: FieldErrors };

export function parseShippingForm(form: FormData): ShippingFormResult {
  const raw = form.get("flatRate");
  const cents = typeof raw === "string" ? eurosToCents(raw) : null;
  if (!isValidFlatRate(cents)) {
    return {
      ok: false,
      errors: { flatRate: `Indiquez un montant en euros, plus de 0 et au plus ${MAX_FLAT_RATE_CENTS / 100} €, par exemple 3,50.` },
    };
  }
  return { ok: true, value: { flatRateCents: cents } };
}
