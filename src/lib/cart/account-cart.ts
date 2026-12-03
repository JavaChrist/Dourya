import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin-db";
import { sanitizeCartItems } from "./items";
import { applyGuestMerge, parseStoredCart } from "./sync";
import type { CartItem } from "./types";

/**
 * Account cart, written by the server only (Admin SDK), one document per account:
 * users/{uid}/cart/current  { items, mergeIds, rev, updatedAt }
 * It holds ids, variants, quantities and personalisation texts only: prices are
 * always computed again from the catalogue. Every function takes the uid of the
 * verified session (never a uid sent by the browser alone).
 */
export type AccountCart = { items: CartItem[]; rev: number };

const cartRef = (uid: string) => adminDb().collection("users").doc(uid).collection("cart").doc("current");

export async function getAccountCart(uid: string): Promise<CartItem[]> {
  return (await getAccountCartState(uid)).items;
}

export async function getAccountCartState(uid: string): Promise<AccountCart> {
  const { items, rev } = parseStoredCart((await cartRef(uid).get()).data());
  return { items, rev };
}

/**
 * Replaces the items. With `baseRev`, the save applies only if nobody wrote since
 * that revision; otherwise nothing is written and the current cart comes back
 * (saved: false) so the browser can replay its edits on it.
 */
export async function saveAccountCart(uid: string, items: unknown, baseRev?: number): Promise<AccountCart & { saved: boolean }> {
  const clean = sanitizeCartItems(items);
  const ref = cartRef(uid);
  return adminDb().runTransaction(async (tx) => {
    const stored = parseStoredCart((await tx.get(ref)).data());
    if (baseRev !== undefined && baseRev !== stored.rev) return { saved: false, items: stored.items, rev: stored.rev };
    const rev = stored.rev + 1;
    tx.set(ref, { items: clean, rev, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { saved: true, items: clean, rev };
  });
}

/** Merges a guest cart version into the account cart. Idempotent per mergeId. */
export async function mergeGuestCart(uid: string, guestItems: unknown, mergeId: string): Promise<AccountCart> {
  const ref = cartRef(uid);
  return adminDb().runTransaction(async (tx) => {
    const next = applyGuestMerge(parseStoredCart((await tx.get(ref)).data()), guestItems, mergeId);
    if (next.applied) tx.set(ref, { items: next.items, mergeIds: next.mergeIds, rev: next.rev, updatedAt: FieldValue.serverTimestamp() });
    return { items: next.items, rev: next.rev };
  });
}

/** Account deletion and tests. */
export async function deleteAccountCart(uid: string): Promise<void> {
  await cartRef(uid).delete();
}
