"use client";

import type { ReactNode } from "react";
import { useCart } from "@/components/cart/CartProvider";

/**
 * Sign-out form: the account cart leaves the screen as soon as the form is sent,
 * and saves still queued for this account are dropped (they could otherwise land
 * after the sign-out). The server action clears the session and redirects.
 */
export function SignOutForm({ action, children }: { action: (formData: FormData) => void | Promise<void>; children: ReactNode }) {
  const { signedOut } = useCart();
  return (
    <form action={action} onSubmit={() => signedOut()}>
      {children}
    </form>
  );
}
