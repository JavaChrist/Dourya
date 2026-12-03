import { lineKey, mergeCarts, sanitizeCartItems } from "./items";
import type { CartItem } from "./types";

/**
 * Account cart stored by the server in users/{uid}/cart/current.
 * The guest cart (browser) is merged into it once per version: each version of
 * the guest cart carries a random mergeId, and the server remembers the last
 * ones it applied, so a retried or doubled merge never changes the cart twice.
 * `rev` goes up at every write: a save made on an older revision is refused
 * (another tab or device wrote in between) instead of silently replacing it.
 */
export type StoredCart = { items: CartItem[]; mergeIds: string[]; rev: number };

/** How many applied guest merges the server remembers. */
export const MERGE_HISTORY = 20;

const MERGE_ID = /^[A-Za-z0-9_-]{8,64}$/;

export function isMergeId(value: unknown): value is string {
  return typeof value === "string" && MERGE_ID.test(value);
}

export function isCartRev(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Reads a Firestore document (or nothing) as a clean stored cart. */
export function parseStoredCart(data: unknown): StoredCart {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const mergeIds = Array.isArray(d.mergeIds) ? d.mergeIds.filter(isMergeId).slice(-MERGE_HISTORY) : [];
  return { items: sanitizeCartItems(d.items), mergeIds, rev: isCartRev(d.rev) ? d.rev : 0 };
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
    rev: stored.rev + 1,
    applied: true,
  };
}

/**
 * Replays this browser's edits on the newer server cart (three-way, per line):
 * a line this browser changed since `base` keeps its local value (or stays removed),
 * every other line takes the server value. Edits made elsewhere are kept.
 */
export function rebaseCartEdits(base: unknown, local: unknown, server: unknown): CartItem[] {
  const byKey = (items: unknown) => new Map(sanitizeCartItems(items).map((i) => [lineKey(i), i] as const));
  const b = byKey(base);
  const l = byKey(local);
  const s = byKey(server);
  const out: CartItem[] = [];
  for (const key of new Set([...s.keys(), ...l.keys()])) {
    const changedHere = b.get(key)?.quantity !== l.get(key)?.quantity;
    const line = changedHere ? l.get(key) : s.get(key);
    if (line) out.push(line);
  }
  return sanitizeCartItems(out);
}
