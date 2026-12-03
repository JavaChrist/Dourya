/** Signed-in customer, from the session cookie (never from the form). */
export type CheckoutCustomer = { uid: string; email: string };

/**
 * E-mail of the order. A signed-in customer always gets the address of the
 * account: the order cannot be tied to one account and confirmed to another
 * address. A guest types it freely. The caller still validates the result.
 */
export function checkoutEmail(formEmail: unknown, customer: CheckoutCustomer | null): string {
  const account = customer?.email.trim().toLowerCase();
  if (account) return account;
  return typeof formEmail === "string" ? formEmail.trim().toLowerCase() : "";
}
