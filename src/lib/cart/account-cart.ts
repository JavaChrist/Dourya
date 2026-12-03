import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin-db";
import { sanitizeCartItems } from "./items";
import { applyGuestMerge, parseStoredCart } from "./sync";
import type { CartItem } from "./types";

/**
 * Account cart, written by the server only (Admin SDK), one document per account:
 * users/{uid}/cart/current  { items, mergeIds, updatedAt }
 * It holds ids, variants, quantities and personalisation texts only: prices are
 * always computed again from the catalogue. Every function takes the uid of the
 * verified session (never a uid sent by the browser alone).
 */
const cartRef = (uid: string) => adminDb().collection("users").doc(uid).collection("cart").doc("current");

export async function getAccountCart(uid: string): Promise<CartItem[]> {
  return parseStoredCart((await cartRef(uid).get()).data()).items;
}

export async function saveAccountCart(uid: string, items: unknown): Promise<CartItem[]> {
  const clean = sanitizeCartItems(items);
  await cartRef(uid).set({ items: clean, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return clean;
}

/** Merges a guest cart version into the account cart. Idempotent per mergeId. */
export async function mergeGuestCart(uid: string, guestItems: unknown, mergeId: string): Promise<CartItem[]> {
  const ref = cartRef(uid);
  return adminDb().runTransaction(async (tx) => {
    const next = applyGuestMerge(parseStoredCart((await tx.get(ref)).data()), guestItems, mergeId);
    if (next.applied) tx.set(ref, { items: next.items, mergeIds: next.mergeIds, updatedAt: FieldValue.serverTimestamp() });
    return next.items;
  });
}

/** Account deletion and tests. */
export async function deleteAccountCart(uid: string): Promise<void> {
  await cartRef(uid).delete();
}
