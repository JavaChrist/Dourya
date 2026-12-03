/**
 * The order this tab sent to payment, kept in sessionStorage (same tab, survives
 * the round trip to Stripe). Only that order, once seen paid, takes its lines
 * out of the cart: a later visit to an old confirmation page, a shared link or a
 * failed or cancelled payment leaves the cart as it is.
 */
const PLACED_STORAGE = "dourya.checkout.placed";
const ATTEMPT_STORAGE = "dourya.checkout.attempt";

export function rememberPlacedOrder(orderId: string, lineKeys: string[]): void {
  try {
    sessionStorage.setItem(PLACED_STORAGE, JSON.stringify({ orderId, lineKeys }));
  } catch {
    // sessionStorage unavailable: the cart is then not emptied automatically.
  }
}

/** Line keys of the order, once, if it is the order this tab placed; null otherwise. */
export function takePlacedOrder(orderId: string): string[] | null {
  try {
    const placed = JSON.parse(sessionStorage.getItem(PLACED_STORAGE) ?? "null") as { orderId?: unknown; lineKeys?: unknown } | null;
    if (!placed || placed.orderId !== orderId || !Array.isArray(placed.lineKeys)) return null;
    sessionStorage.removeItem(PLACED_STORAGE);
    sessionStorage.removeItem(ATTEMPT_STORAGE);
    return placed.lineKeys.filter((k): k is string => typeof k === "string");
  } catch {
    return null;
  }
}
