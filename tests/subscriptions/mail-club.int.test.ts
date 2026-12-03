import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { handleStripeWebhook } from "@/lib/checkout/service";
import { adminDb } from "@/lib/firebase/admin-db";
import type { StripeAccess } from "@/lib/payments/stripe";
import { StripeError, type StripeClient } from "@/lib/payments/stripe-client";
import type { CreateCustomerInput, CreateSubscriptionCheckoutInput, InvoiceRefund, InvoiceView, SubscriptionClient, SubscriptionView } from "@/lib/payments/stripe-subscriptions";
import { createMailClubWithdrawal, getWithdrawal, setWithdrawalStatus } from "@/lib/withdrawals/repository";
import { getUserSubscription, listDeliveries, listUserDeliveries, markDeliverySent } from "@/lib/subscriptions/repository";
import { cancelMailClub, confirmMailClubReturn, handleSubscriptionEvent, startMailClub } from "@/lib/subscriptions/service";
import { mailClubSwitch } from "@/lib/subscriptions/switch";

// Fictitious data only, on the emulators: no real customer, key or Stripe account.
const host = () => process.env.FIRESTORE_EMULATOR_HOST;
beforeEach(async () => {
  await fetch(`http://${host()}/emulator/v1/projects/demo-dourya/databases/(default)/documents`, { method: "DELETE" });
});

const T0 = new Date("2026-01-10T10:00:00Z");
const ORIGIN = "https://shop.example.test";
const OPEN = { checkoutEnabled: true, allowDemoCheckoutInTestMode: false, test: false };
const TEST_OPEN = { ...OPEN, test: true };
const shipping = { name: "Client Test", line1: "1 rue Test", postalCode: "75000", city: "Paris", country: "FR" };

const sub = (over: Partial<SubscriptionView> = {}): SubscriptionView => ({
  id: "sub_a",
  customerId: "cus_a",
  status: "active",
  uid: "user_a",
  currentPeriodEnd: 1_770_000_000,
  cancelAtPeriodEnd: false,
  priceCents: 1195,
  shipping,
  livemode: false,
  ...over,
});
const inv = (over: Partial<InvoiceView> & { id: string }): InvoiceView => ({ subscriptionId: "sub_a", paid: true, amountPaidCents: 1195, paidAt: 1_768_000_000, livemode: false, ...over });
// Events of Stripe's test mode, like the fake key (mode "test").
const subEvent = (type: string, subscriptionId: string, livemode = false) => ({ kind: "subscription" as const, type, subscriptionId, livemode });
const invEvent = (type: string, invoiceId: string, livemode = false) => ({ kind: "invoice" as const, type, invoiceId, livemode });

/** In-memory Stripe Billing: subscriptions and invoices set by the test. */
function fakeBilling() {
  const subs = new Map<string, SubscriptionView>();
  const invoices = new Map<string, InvoiceView>();
  const sessions = new Map<string, { uid: string | null; subscriptionId: string | null; complete: boolean }>();
  const created: CreateSubscriptionCheckoutInput[] = [];
  const customers: CreateCustomerInput[] = [];
  const customerIds = new Map<string, string>();
  /** Payment intent -> the invoice it paid and what was refunded (charge.refunded). */
  const refunds = new Map<string, InvoiceRefund>();
  const notFound = () => new StripeError("not_found", 404);
  const client: SubscriptionClient = {
    async createCustomer(input) {
      // Same idempotency key, same customer (as Stripe does).
      if (!customerIds.has(input.idempotencyKey)) {
        customers.push(input);
        customerIds.set(input.idempotencyKey, `cus_test${customerIds.size + 1}`);
      }
      return { id: customerIds.get(input.idempotencyKey)! };
    },
    async createSubscriptionCheckout(input) {
      created.push(input);
      return { id: "cs_test_sub1", url: "https://checkout.stripe.com/c/pay/cs_test_sub1" };
    },
    async getSubscriptionCheckout(id) {
      const s = sessions.get(id);
      if (!s) throw notFound();
      return { id, ...s };
    },
    async getSubscription(id) {
      const s = subs.get(id);
      if (!s) throw notFound();
      return { ...s };
    },
    async getInvoice(id) {
      const i = invoices.get(id);
      if (!i) throw notFound();
      return { ...i };
    },
    async getInvoiceRefund(paymentIntentId) {
      const r = refunds.get(paymentIntentId);
      return r ? { ...r } : null;
    },
    async cancelAtPeriodEnd(id) {
      const s = subs.get(id);
      if (!s) throw notFound();
      s.cancelAtPeriodEnd = true;
      return { ...s };
    },
    async cancelNow(id) {
      const s = subs.get(id);
      if (!s) throw notFound();
      s.status = "canceled";
      return { ...s };
    },
  };
  // A Mail Club payment has no Checkout Session behind its PaymentIntent.
  const checkout = { findSessionIdByPaymentIntent: async () => null } as unknown as StripeClient;
  const access: StripeAccess = { client: checkout, mode: "test", subscriptions: client };
  return { client, access, subs, invoices, sessions, created, customers, refunds };
}

describe("Mail Club webhook", () => {
  it("saves the subscription and records one pack per paid invoice", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub({ livemode: true }));
    b.invoices.set("in_1", inv({ id: "in_1", livemode: true }));

    expect(await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a", true), b.client, T0)).toBe(200);
    expect(await handleSubscriptionEvent(invEvent("invoice.paid", "in_1", true), b.client, T0)).toBe(200);
    // Stripe resends the event: still one pack.
    expect(await handleSubscriptionEvent(invEvent("invoice.paid", "in_1", true), b.client, T0)).toBe(200);

    expect(await getUserSubscription("user_a")).toMatchObject({ id: "sub_a", status: "active", priceCents: 1195, shipping, test: false });
    const packs = await listUserDeliveries("user_a");
    expect(packs).toHaveLength(1);
    expect(packs[0]).toMatchObject({ id: "in_1", amountCents: 1195, status: "to_send", shipping, test: false });

    expect(await markDeliverySent("in_1", "admin_1", T0)).toBe("sent");
    expect(await markDeliverySent("in_1", "admin_1", T0)).toBe("not_found");
    expect(await listDeliveries("to_send")).toHaveLength(0);
  });

  it("100 % coupon (nothing to pay): the subscription is validated and one pack is recorded, once", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub());
    b.invoices.set("in_free", inv({ id: "in_free", amountPaidCents: 0 }));
    b.sessions.set("cs_test_free", { uid: "user_a", subscriptionId: "sub_a", complete: true });

    // Return page then webhooks, each one possibly resent by Stripe.
    await confirmMailClubReturn("user_a", "cs_test_free", b.access, T0);
    for (let i = 0; i < 2; i++) {
      expect(await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0)).toBe(200);
      expect(await handleSubscriptionEvent(invEvent("invoice.paid", "in_free"), b.client, T0)).toBe(200);
    }
    expect(await getUserSubscription("user_a")).toMatchObject({ id: "sub_a", status: "active" });
    const packs = await listUserDeliveries("user_a");
    expect(packs).toHaveLength(1);
    expect(packs[0]).toMatchObject({ id: "in_free", amountCents: 0, status: "to_send" });
  });

  it("a return page for another customer's free session validates nothing", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub());
    b.sessions.set("cs_test_free", { uid: "user_a", subscriptionId: "sub_a", complete: true });
    b.sessions.set("cs_test_wait", { uid: "user_b", subscriptionId: "sub_a", complete: false });
    await confirmMailClubReturn("user_b", "cs_test_free", b.access, T0);
    await confirmMailClubReturn("user_b", "cs_test_wait", b.access, T0);
    expect(await getUserSubscription("user_a")).toBeNull();
    expect(await getUserSubscription("user_b")).toBeNull();
  });

  it("records no pack for a failed invoice and ignores foreign subscriptions", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub({ status: "past_due" }));
    b.subs.set("sub_x", sub({ id: "sub_x", uid: null }));
    b.invoices.set("in_2", inv({ id: "in_2", paid: false, amountPaidCents: 0, paidAt: null }));

    expect(await handleSubscriptionEvent(invEvent("invoice.payment_failed", "in_2"), b.client, T0)).toBe(200);
    expect(await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_x"), b.client, T0)).toBe(200);
    expect(await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_gone"), b.client, T0)).toBe(200);

    expect((await getUserSubscription("user_a"))?.status).toBe("past_due");
    expect(await listUserDeliveries("user_a")).toHaveLength(0);
    expect((await adminDb().collection("subscriptions").doc("sub_x").get()).exists).toBe(false);
  });

  it("never moves a stored subscription to another customer", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub());
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);
    b.subs.set("sub_a", sub({ uid: "user_b", status: "canceled" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a"), b.client, T0);
    expect(await getUserSubscription("user_b")).toBeNull();
    expect((await getUserSubscription("user_a"))?.status).toBe("active");
  });

  it("marks TEST data, which is never posted", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub());
    b.invoices.set("in_1", inv({ id: "in_1" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);
    await handleSubscriptionEvent(invEvent("invoice.paid", "in_1"), b.client, T0);

    expect(await getUserSubscription("user_a")).toMatchObject({ id: "sub_a", test: true });
    expect((await adminDb().collection("subscriptions").doc("sub_a").get()).get("livemode")).toBe(false);
    const [pack] = await listDeliveries("to_send");
    expect(pack).toMatchObject({ id: "in_1", test: true });
    expect((await adminDb().collection("mailClubDeliveries").doc("in_1").get()).get("livemode")).toBe(false);
    // The admin cannot mark a TEST pack as posted.
    expect(await markDeliverySent("in_1", "admin_1", T0)).toBe("not_found");
  });

  it("a TEST event never writes or changes real data", async () => {
    const b = fakeBilling();
    // Event says test, object says live (or the reverse): nothing stored.
    b.subs.set("sub_a", sub({ livemode: true }));
    expect(await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a", false), b.client, T0)).toBe(200);
    b.invoices.set("in_1", inv({ id: "in_1", livemode: true }));
    expect(await handleSubscriptionEvent(invEvent("invoice.paid", "in_1", false), b.client, T0)).toBe(200);
    expect(await getUserSubscription("user_a")).toBeNull();
    expect(await listDeliveries("to_send")).toHaveLength(0);

    // A stored real subscription keeps its mode: a TEST copy of the same id is refused.
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a", true), b.client, T0);
    b.subs.set("sub_a", sub({ status: "canceled", livemode: false }));
    await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a", false), b.client, T0);
    expect(await getUserSubscription("user_a")).toMatchObject({ status: "active", test: false });
  });

  it("asks Stripe to retry when Stripe cannot be reached", async () => {
    const b = fakeBilling();
    b.client.getSubscription = async () => {
      throw new StripeError("network", null);
    };
    expect(await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a"), b.client, T0)).toBe(500);
  });
});

describe("Mail Club webhook route: key mode against event mode", () => {
  // Fictitious secret, signed like Stripe does.
  const SECRET = `whsec_${"m".repeat(24)}`;
  const signed = (type: string, id: string, livemode: boolean) => {
    const raw = JSON.stringify({ id: "evt_test", type, livemode, data: { object: { id } } });
    const t = Math.floor(T0.getTime() / 1000);
    return { raw, sig: `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${raw}`).digest("hex")}` };
  };

  it("a TEST event never reaches the data with a live key, nor a live event with a test key", async () => {
    const b = fakeBilling();
    let reads = 0;
    const get = b.client.getSubscription;
    b.client.getSubscription = async (id) => (reads++, get(id));
    b.subs.set("sub_a", sub());

    const live = { ...b.access, mode: "live" as const };
    const e1 = signed("customer.subscription.created", "sub_a", false);
    expect(await handleStripeWebhook(e1.raw, e1.sig, live, SECRET, T0)).toBe(200);
    const e2 = signed("customer.subscription.created", "sub_a", true);
    expect(await handleStripeWebhook(e2.raw, e2.sig, b.access, SECRET, T0)).toBe(200);
    expect(reads).toBe(0);
    expect(await getUserSubscription("user_a")).toBeNull();

    // Same mode on both sides: handled, stored as TEST.
    expect(await handleStripeWebhook(e1.raw, e1.sig, b.access, SECRET, T0)).toBe(200);
    expect(await getUserSubscription("user_a")).toMatchObject({ id: "sub_a", test: true });
  });
});

describe("Mail Club customer flows", () => {
  const user = { uid: "user_a", email: "client@example.test", shipping };

  it("starts a subscription only when open, with the terms accepted, once", async () => {
    const b = fakeBilling();
    // Live key outside production: the Mail Club stays closed (real subscriptions are for dourya.fr only).
    expect(await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: true, stripe: b.access, sw: { ...OPEN, checkoutEnabled: false }, origin: ORIGIN, now: T0 })).toEqual({ kind: "closed", reason: "checkout_closed" });
    expect(await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: true, stripe: { ...b.access, mode: "live" }, sw: mailClubSwitch({ VERCEL_ENV: "preview" }, "live", user.uid), origin: ORIGIN, now: T0 })).toMatchObject({ kind: "closed" });
    expect(await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: false, stripe: b.access, sw: OPEN, origin: ORIGIN, now: T0 })).toEqual({ kind: "terms" });
    // The TEST opening never works with a live key.
    expect(await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: true, stripe: { ...b.access, mode: "live" }, sw: TEST_OPEN, origin: ORIGIN, now: T0 })).toEqual({ kind: "closed", reason: "checkout_closed" });
    expect(b.created).toHaveLength(0);

    const started = await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: true, stripe: b.access, sw: OPEN, origin: ORIGIN, now: T0 });
    expect(started).toEqual({ kind: "redirect", url: "https://checkout.stripe.com/c/pay/cs_test_sub1" });
    expect(b.created[0]).toMatchObject({ uid: "user_a", priceCents: 1195, successUrl: `${ORIGIN}/mon-compte/abonnement?session={CHECKOUT_SESSION_ID}` });

    // Back from Stripe: a session of another customer is not accepted.
    b.subs.set("sub_a", sub());
    b.sessions.set("cs_test_sub1", { uid: "user_a", subscriptionId: "sub_a", complete: true });
    await confirmMailClubReturn("user_b", "cs_test_sub1", b.access, T0);
    expect(await getUserSubscription("user_b")).toBeNull();
    await confirmMailClubReturn("user_a", "cs_test_sub1", b.access, T0);
    expect((await getUserSubscription("user_a"))?.status).toBe("active");

    expect(await startMailClub({ user: { uid: user.uid, email: user.email }, shipping: user.shipping, acceptTerms: true, stripe: b.access, sw: OPEN, origin: ORIGIN, now: T0 })).toEqual({ kind: "already" });
  });

  it("cancels at the end of the period, only the customer's own subscription", async () => {
    const b = fakeBilling();
    expect(await cancelMailClub("user_a", b.access, T0)).toBe("none");
    b.subs.set("sub_a", sub());
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);

    expect(await cancelMailClub("user_b", b.access, T0)).toBe("none");
    expect(await cancelMailClub("user_a", b.access, T0)).toBe("ok");
    expect(await getUserSubscription("user_a")).toMatchObject({ status: "active", cancelAtPeriodEnd: true });
    expect(await cancelMailClub("user_a", b.access, T0)).toBe("already");
  });
});

describe("Mail Club delivery address, validated before payment", () => {
  const user = { uid: "user_a", email: "client@example.test" };
  const corsica = { name: "Client Test", line1: "2 cours Test", postalCode: "20000", city: "Ajaccio", country: "FR" };
  const start = (b: ReturnType<typeof fakeBilling>, address: typeof shipping) =>
    startMailClub({ user, acceptTerms: true, shipping: address, stripe: b.access, sw: OPEN, origin: ORIGIN, now: T0 });

  it("refuses overseas departments, Monaco and other countries before any Stripe call", async () => {
    const b = fakeBilling();
    for (const address of [
      { ...shipping, postalCode: "97400", city: "Saint-Denis" },
      { ...shipping, postalCode: "98000", city: "Monaco" },
      { ...shipping, country: "MC", postalCode: "98000", city: "Monaco" },
      { ...shipping, country: "BE", postalCode: "1000", city: "Bruxelles" },
    ])
      expect(await start(b, address)).toEqual({ kind: "address" });
    expect(b.customers).toHaveLength(0);
    expect(b.created).toHaveLength(0);
  });

  it("creates the Stripe customer with the validated address, saves it, and Checkout collects none", async () => {
    const b = fakeBilling();
    expect(await start(b, corsica)).toMatchObject({ kind: "redirect" });
    // Double click: same customer, same page.
    expect(await start(b, corsica)).toMatchObject({ kind: "redirect" });
    expect(b.customers).toHaveLength(1);
    expect(b.customers[0]).toMatchObject({ uid: "user_a", email: "client@example.test", shipping: corsica });
    expect(b.created[0]).toMatchObject({ uid: "user_a", customerId: "cus_test1" });
    expect(b.created[0]).not.toHaveProperty("shippingCountries");
    const saved = (await adminDb().collection("mailClubAddresses").doc("cus_test1").get()).data();
    expect(saved).toMatchObject({ uid: "user_a", shipping: corsica, livemode: false });

    // Another address in the same half hour: another customer, never a reused Stripe request.
    expect(await start(b, shipping)).toMatchObject({ kind: "redirect" });
    expect(b.customers).toHaveLength(2);
    expect(b.created.at(-1)).toMatchObject({ customerId: "cus_test2" });
  });

  it("keeps the validated address when Stripe returns another one, and raises an alert", async () => {
    const b = fakeBilling();
    await start(b, corsica);
    const changed = { name: "Autre Nom", line1: "9 rue Ailleurs", postalCode: "97400", city: "Saint-Denis", country: "FR" };
    b.subs.set("sub_a", sub({ customerId: "cus_test1", shipping: changed }));
    b.invoices.set("in_1", inv({ id: "in_1" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);
    await handleSubscriptionEvent(invEvent("invoice.paid", "in_1"), b.client, T0);

    expect(await getUserSubscription("user_a")).toMatchObject({ shipping: corsica, shippingValidated: true, addressAlert: "stripe_changed" });
    const [pack] = await listUserDeliveries("user_a");
    expect(pack).toMatchObject({ id: "in_1", shipping: corsica, addressAlert: "stripe_changed" });

    // Stripe back to the validated address: the alert goes away, the address stays.
    b.subs.set("sub_a", sub({ customerId: "cus_test1", shipping: corsica }));
    await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a"), b.client, T0);
    expect(await getUserSubscription("user_a")).toMatchObject({ shipping: corsica, shippingValidated: true, addressAlert: null });
  });

  it("ignores an address saved for another account or in the other mode", async () => {
    await adminDb().collection("mailClubAddresses").doc("cus_other").set({ uid: "user_b", shipping: corsica, livemode: false });
    await adminDb().collection("mailClubAddresses").doc("cus_live").set({ uid: "user_c", shipping: corsica, livemode: true });
    const b = fakeBilling();
    b.subs.set("sub_a", sub({ customerId: "cus_other" }));
    b.subs.set("sub_c", sub({ id: "sub_c", uid: "user_c", customerId: "cus_live" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_c"), b.client, T0);
    expect(await getUserSubscription("user_a")).toMatchObject({ shipping, shippingValidated: false, addressAlert: null });
    expect(await getUserSubscription("user_c")).toMatchObject({ shipping, shippingValidated: false });
  });

  it("existing subscriptions (no validated address) keep working, packs already paid keep their address", async () => {
    const b = fakeBilling();
    b.subs.set("sub_a", sub());
    b.invoices.set("in_1", inv({ id: "in_1" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.created", "sub_a"), b.client, T0);
    await handleSubscriptionEvent(invEvent("invoice.paid", "in_1"), b.client, T0);

    // The customer's address changes at Stripe, outside the delivery zone.
    const overseas = { ...shipping, postalCode: "97400", city: "Saint-Denis" };
    b.subs.set("sub_a", sub({ shipping: overseas }));
    b.invoices.set("in_2", inv({ id: "in_2" }));
    await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a"), b.client, T0);
    await handleSubscriptionEvent(invEvent("invoice.paid", "in_2"), b.client, T0);

    expect(await getUserSubscription("user_a")).toMatchObject({ shipping: overseas, shippingValidated: false, addressAlert: "outside_zone" });
    const packs = Object.fromEntries((await listUserDeliveries("user_a")).map((d) => [d.id, d]));
    expect(packs.in_1).toMatchObject({ shipping, addressAlert: null });
    expect(packs.in_2).toMatchObject({ shipping: overseas, addressAlert: "outside_zone" });

    // Stripe no longer gives an address: the last known one stays.
    b.subs.set("sub_a", sub({ shipping: null }));
    await handleSubscriptionEvent(subEvent("customer.subscription.updated", "sub_a"), b.client, T0);
    expect((await getUserSubscription("user_a"))?.shipping).toEqual(overseas);
  });
});

describe("Mail Club withdrawal settled by the Stripe refund", () => {
  const SECRET = `whsec_${"r".repeat(24)}`;
  const refundEvent = (paymentIntent: string, livemode = false) => {
    const raw = JSON.stringify({ id: "evt_test", type: "charge.refunded", livemode, data: { object: { id: "ch_test", payment_intent: paymentIntent } } });
    const t = Math.floor(T0.getTime() / 1000);
    return { raw, sig: `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${raw}`).digest("hex")}` };
  };
  const withdraw = () =>
    createMailClubWithdrawal({ subscriptionId: "sub_a", uid: "user_a", name: "Client Test", email: "client@example.test", subscriptionCreatedAt: null, livemode: false, now: T0 });
  const setup = () => {
    const b = fakeBilling();
    b.invoices.set("in_r", inv({ id: "in_r" }));
    b.refunds.set("pi_mc1", { invoiceId: "in_r", refundedCents: 1195, livemode: false });
    return b;
  };
  const send = (b: ReturnType<typeof fakeBilling>, pi = "pi_mc1", livemode = false) => {
    const e = refundEvent(pi, livemode);
    return handleStripeWebhook(e.raw, e.sig, b.access, SECRET, T0);
  };

  it("finds the subscription through the invoice and marks the open withdrawal « refunded », once", async () => {
    const b = setup();
    await withdraw();
    expect(await send(b)).toBe(200);
    expect(await getWithdrawal("mail_club", "sub_a")).toMatchObject({ status: "refunded", handledAt: T0.toISOString() });
    expect((await adminDb().collection("withdrawals").doc("mail_club_sub_a").get()).get("handledBy")).toBe("stripe_webhook");
    // Resent, or closed later by the admin: never moved back.
    expect(await send(b)).toBe(200);
    expect(await setWithdrawalStatus("mail_club_sub_a", "closed", "admin_1", T0)).toBe(true);
    expect(await send(b)).toBe(200);
    expect(await getWithdrawal("mail_club", "sub_a")).toMatchObject({ status: "closed" });
  });

  it("changes nothing without a refund, without a withdrawal, or for another payment", async () => {
    const b = setup();
    expect(await send(b)).toBe(200);
    expect(await getWithdrawal("mail_club", "sub_a")).toBeNull();
    await withdraw();
    b.refunds.set("pi_mc1", { invoiceId: "in_r", refundedCents: 0, livemode: false });
    expect(await send(b)).toBe(200);
    expect(await send(b, "pi_other")).toBe(200);
    expect(await getWithdrawal("mail_club", "sub_a")).toMatchObject({ status: "received" });
  });

  it("a refund of the other Stripe mode is ignored", async () => {
    const b = setup();
    await withdraw();
    expect(await send(b, "pi_mc1", true)).toBe(200);
    b.refunds.set("pi_mc1", { invoiceId: "in_r", refundedCents: 1195, livemode: true });
    expect(await send(b)).toBe(200);
    expect(await getWithdrawal("mail_club", "sub_a")).toMatchObject({ status: "received" });
  });

  it("asks Stripe to retry when Stripe cannot be reached", async () => {
    const b = setup();
    await withdraw();
    b.client.getInvoiceRefund = async () => {
      throw new StripeError("network", null);
    };
    expect(await send(b)).toBe(500);
    expect(await getWithdrawal("mail_club", "sub_a")).toMatchObject({ status: "received" });
  });
});
