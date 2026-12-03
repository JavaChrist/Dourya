"use server";

import { getSessionUser } from "@/lib/auth/dal";
import { getAccountCart, mergeGuestCart, saveAccountCart } from "@/lib/cart/account-cart";
import { isMergeId } from "@/lib/cart/sync";
import type { CartItem } from "@/lib/cart/types";
import { errorCode, logEvent } from "@/lib/log";
import { allowAll } from "@/lib/security/limit";

/**
 * Account cart actions. The owner always comes from the verified session cookie.
 * The browser also sends the owner it believes in: a write is refused when it does
 * not match the session (sign-out, account change, expired session), so a late
 * save from an old tab can never land in another account's cart.
 */
export type CartState = { owner: null } | { owner: string; items: CartItem[] };
export type CartWriteResult = { ok: true; items: CartItem[] } | { ok: false; reason: "owner_changed" | "rate_limited" | "failed" };

export async function cartStateAction(): Promise<CartState> {
  const user = await getSessionUser();
  if (!user) return { owner: null };
  return { owner: user.uid, items: await getAccountCart(user.uid) };
}

async function checkOwner(owner: unknown): Promise<{ uid: string } | CartWriteResult> {
  const user = await getSessionUser();
  if (!user || typeof owner !== "string" || owner !== user.uid) return { ok: false, reason: "owner_changed" };
  if (!(await allowAll([["cart:write", `uid:${user.uid}`]]))) return { ok: false, reason: "rate_limited" };
  return { uid: user.uid };
}

export async function saveAccountCartAction(owner: unknown, items: unknown): Promise<CartWriteResult> {
  const check = await checkOwner(owner);
  if (!("uid" in check)) return check;
  try {
    return { ok: true, items: await saveAccountCart(check.uid, items) };
  } catch (error) {
    logEvent("cart_save_error", { code: errorCode(error) });
    return { ok: false, reason: "failed" };
  }
}

export async function mergeGuestCartAction(owner: unknown, guestItems: unknown, mergeId: unknown): Promise<CartWriteResult> {
  if (!isMergeId(mergeId)) return { ok: false, reason: "failed" };
  const check = await checkOwner(owner);
  if (!("uid" in check)) return check;
  try {
    return { ok: true, items: await mergeGuestCart(check.uid, guestItems, mergeId) };
  } catch (error) {
    logEvent("cart_merge_error", { code: errorCode(error) });
    return { ok: false, reason: "failed" };
  }
}
