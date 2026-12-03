/**
 * Commerce settings. Nothing here is a business decision taken for DOURYA:
 * every value that depends on the merchant stays "not confirmed" until she
 * validates it.
 */

/**
 * VAT status of the merchant. null = not confirmed yet: prices are shown
 * without any "TTC" or "TVA non applicable" mention.
 *
 * Possible values once confirmed:
 * - { kind: "franchise" }                       VAT exemption (franchise en base)
 * - { kind: "vat", ratePercent: 20 }            VAT applies, prices include VAT
 */
export type TaxStatus = { kind: "franchise" } | { kind: "vat"; ratePercent: number };

export const taxConfig: { status: TaxStatus | null } = {
  status: { kind: "franchise" },
};

/** Mention shown next to prices, or null while the VAT status is not confirmed. */
export function priceMention(status: TaxStatus | null = taxConfig.status): string | null {
  if (!status) return null;
  if (status.kind === "franchise") return "TVA non applicable, art. 293 B du CGI";
  return "TTC";
}

export const commerceConfig = {
  currency: "EUR",
  /** Default cap for one cart line when the product sets none. */
  maxQuantityPerLine: 10,
  /** Max number of distinct lines accepted by the server. */
  maxCartLines: 50,
  /**
   * Sales open on dourya.fr (opening PR, 3 December 2026). Demo products are
   * never purchasable. Set back to false to close the checkout at once.
   */
  checkoutEnabled: true,
  /** Shipping is computed in Lot 4: no estimate is shown before that. */
  shippingEstimateEnabled: false,
  /**
   * Guest checkout (no account needed to order). On by default: making an account
   * mandatory needs the merchant's validation. Used from Lot 4.
   */
  guestCheckoutEnabled: true,
  /**
   * How long stock is held while a Stripe payment is awaited. Technical value
   * to be confirmed by the merchant; the hold is released when the payment
   * fails, expires or is cancelled.
   */
  stockReservationMinutes: 30,
} as const;

/**
 * Stripe payment settings. Every Checkout Session asks for the card only with
 * `allowed_payment_method_types` (Stripe refuses `payment_method_types` since
 * API 2026-09-30.endive), and the server refuses any session Stripe answers
 * with another type (Link...). Link must also be off in the Stripe dashboard
 * (Settings > Payment methods, test and live): "Prêt à ouvrir" checks it.
 * Amounts are always in EUR cents, recomputed on the server.
 */
export const paymentConfig = {
  provider: "stripe",
  /**
   * A live Stripe key (sk_live_/rk_live_) is accepted on the production
   * deployment only (opening PR, 3 December 2026). Previews keep a test key.
   * Set back to false to refuse any real payment.
   */
  allowLive: true,
  /**
   * Lets the demo products go through checkout, with a Stripe TEST key only,
   * to run the test scenarios before real products exist. Never with a live key.
   */
  allowDemoCheckoutInTestMode: false,
  /**
   * Payment methods shown in the checkout summary (display only: Stripe offers
   * the methods enabled in its dashboard). Card is always shown. Apple Pay and
   * Google Pay stay hidden on the public site until a real payment has been
   * validated on compatible devices (Safari on iPhone/Mac with a card in
   * Wallet; Chrome/Android with Google Pay); then set `shown` to true.
   * `logo`: path under public/ of the OFFICIAL mark (Apple Pay Marketing
   * Guidelines, Google Pay Brand Guidelines), never redrawn. null = the name
   * is shown as text instead.
   * The stripe-test preview shows them already, to check the layout.
   */
  display: {
    applePay: { shown: false, logo: null as string | null },
    googlePay: { shown: false, logo: null as string | null },
  },
} as const;

export const accountConfig = {
  maxAddresses: 5,
  /** Countries offered for addresses. To adjust in Lot 4 with the real shipping zones (not confirmed yet). */
  addressCountries: [{ code: "FR", name: "France" }],
} as const;

/**
 * Mail Club: a different pack every month, sold as a monthly subscription
 * (Stripe Billing) renewed on the anniversary date, delivery included, no
 * commitment: the customer cancels from « Mon compte » and no further payment
 * is taken (the month already paid is still sent). The price is sent to
 * Stripe with each new subscription (no product to create in the dashboard);
 * changing it here only applies to new subscribers.
 * Sale gated by mailClubSwitch (subscriptions/switch.ts): real subscriptions
 * on dourya.fr with the live key; the stripe-test preview and the authorised
 * test account keep a Stripe test key.
 */
export const mailClubConfig = {
  /** Real (live) subscriptions: open since the opening (3 December 2026). Set back to false to close new subscriptions at once. */
  liveEnabled: true,
  productName: "Mail Club DOURYA",
  priceCents: 1195,
  /** Countries a delivery address may be in (ISO codes), checked on dourya.fr before payment. */
  shippingCountries: ["FR"],
} as const;
