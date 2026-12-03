"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { takePlacedOrder } from "@/components/checkout/placed-order";
import { lineKey } from "@/lib/cart/items";

/**
 * Rendered only once the server saw the order paid at Stripe. Takes the paid
 * lines out of the cart (guest or account), only if this tab placed that order:
 * anything added since, in this tab or on another device, stays.
 */
export function ClearCartOnPaid({ orderId }: { orderId: string }) {
  const { ready, items, replaceAll } = useCart();
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const paid = takePlacedOrder(orderId);
    if (!paid) return;
    const keys = new Set(paid);
    replaceAll(items.filter((i) => !keys.has(lineKey(i))));
  }, [ready, orderId, items, replaceAll]);
  return null;
}
