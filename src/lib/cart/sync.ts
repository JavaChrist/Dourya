import { mergeCarts, sanitizeCartItems } from "./items";
import type { CartItem } from "./types";

/**
 * Account cart stored by the server in users/{uid}/cart/current.
 * The guest cart (browser) is merged into it once per version: each version of
 * the guest cart carries a random mergeId, and the server remembers the last
 * ones it applied, so a retried or doubled merge never changes the cart twice.
 */
export type StoredCart = { items: CartItem[]; mergeIds: string[] };

/** How many applied guest merges the server remembers. */
export const MERGE_HISTORY = 20;

const MERGE_ID = /^[A-Za-z0-9_-]{8,64}$/;

export function isMergeId(value: unknown): value is string {
  return typeof value === "string" && MERGE_ID.test(value);
}

/** Reads a Firestore document (or nothing) as a clean stored cart. */
export function parseStoredCart(data: unknown): StoredCart {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const mergeIds = Array.isArray(d.mergeIds) ? d.mergeIds.filter(isMergeId).slice(-MERGE_HISTORY) : [];
  return { items: sanitizeCartItems(d.items), mergeIds };
}

/**
 * Applies a guest cart to the account cart. Same line in both: the highest
 * quantity is kept (mergeCarts). A mergeId already applied changes nothing.
 */
export function applyGuestMerge(stored: StoredCart, guestItems: unknown, mergeId: string): StoredCart & { applied: boolean } {
  if (stored.mergeIds.includes(mergeId)) return { ...stored, applied: false };
  return {
    items: mergeCarts(stored.items, guestItems),
    mergeIds: [...stored.mergeIds, mergeId].slice(-MERGE_HISTORY),
    applied: true,
  };
}
