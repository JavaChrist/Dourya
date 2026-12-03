import { describe, expect, it, vi } from "vitest";
import {
  STRIPE_API,
  acceptedKeyMode,
  isCardOnly,
  StripeError,
  createStripeClient,
  encodeForm,
  isStripeCheckoutUrl,
  parsePaymentMethodSettings,
  parseSession,
  readPaymentMethodSettings,
  stripeErrorDetail,
  stripeKeyIssue,
  stripeKeyMode,
} from "./stripe-client";

// Fictitious key and ids: never a real Stripe value.
const KEY = `sk_test_${"x".repeat(24)}`;

const session = (over: Record<string, unknown> = {}) => ({
  id: "cs_test_abc",
  object: "checkout.session",
  status: "open",
  payment_status: "unpaid",
  amount_total: 1200,
  currency: "eur",
  metadata: { orderId: "ord_1" },
  url: "https://checkout.stripe.com/c/pay/cs_test_abc",
  payment_intent: null,
  payment_method_types: ["card"],
  ...over,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("stripeKeyMode", () => {
  it("reads test or live from the prefix, rejects anything else", () => {
    expect(stripeKeyMode(KEY)).toBe("test");
    expect(stripeKeyMode(`sk_live_${"x".repeat(24)}`)).toBe("live");
    expect(stripeKeyMode(`rk_test_${"x".repeat(24)}`)).toBe("test");
    expect(stripeKeyMode(`pk_test_${"x".repeat(24)}`)).toBeNull();
    expect(stripeKeyMode("sk_test_short")).toBeNull();
    expect(stripeKeyMode(undefined)).toBeNull();
  });
});

describe("stripeKeyIssue", () => {
  const tail = "x".repeat(24);
  it("names why a key was refused, as a fixed category", () => {
    expect(stripeKeyIssue(`sk_live_${tail}`)).toBeNull();
    expect(stripeKeyIssue(` ${KEY}\n`)).toBeNull();
    expect(stripeKeyIssue(undefined)).toBe("missing");
    expect(stripeKeyIssue("   ")).toBe("missing");
    expect(stripeKeyIssue(`pk_live_${tail}`)).toBe("publishable");
    expect(stripeKeyIssue(`whsec_${tail}`)).toBe("webhook_secret");
    expect(stripeKeyIssue(`"sk_live_${tail}"`)).toBe("quoted");
    expect(stripeKeyIssue(`Bearer sk_live_${tail}`)).toBe("inner_whitespace");
    expect(stripeKeyIssue(`STRIPE_SECRET_KEY=sk_live_${tail}`)).toBe("unknown_prefix");
    expect(stripeKeyIssue(`sk_live_${tail.slice(0, 12)}\n${tail.slice(12)}`)).toBe("inner_whitespace");
    expect(stripeKeyIssue("sk_live_short")).toBe("too_short");
    expect(stripeKeyIssue(`sk_live_${tail}-x`)).toBe("unexpected_chars");
  });
});

describe("acceptedKeyMode", () => {
  it("accepts a live key only on the production deployment", () => {
    expect(acceptedKeyMode("live", "production")).toBe("live");
    expect(acceptedKeyMode("live", "preview")).toBeNull();
    expect(acceptedKeyMode("live", "development")).toBeNull();
    expect(acceptedKeyMode("live", undefined)).toBeNull();
  });
  it("accepts a test key everywhere and keeps a missing key missing", () => {
    expect(acceptedKeyMode("test", "production")).toBe("test");
    expect(acceptedKeyMode("test", undefined)).toBe("test");
    expect(acceptedKeyMode(null, "production")).toBeNull();
  });
});

describe("isStripeCheckoutUrl", () => {
  it("accepts only https pages on checkout.stripe.com", () => {
    expect(isStripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_abc")).toBe(true);
    expect(isStripeCheckoutUrl("http://checkout.stripe.com/c/pay")).toBe(false);
    expect(isStripeCheckoutUrl("https://checkout.stripe.com.evil.test/")).toBe(false);
    expect(isStripeCheckoutUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("parseSession", () => {
  it("maps open, expired, paid and keeps the url only while open", () => {
    expect(parseSession(session())).toEqual({ id: "cs_test_abc", status: "open", amountCents: 1200, currency: "eur", refundedCents: 0, orderId: "ord_1", paymentMethodTypes: ["card"], url: "https://checkout.stripe.com/c/pay/cs_test_abc" });
    expect(parseSession(session({ status: "expired", url: null }))).toMatchObject({ status: "expired" });
    expect(parseSession(session({ status: "complete", payment_status: "paid" }))).not.toHaveProperty("url");
  });

  it("gives no payment page to a session that accepts anything but the card (Link left on, missing list)", () => {
    for (const types of [["card", "link"], ["link"], [], undefined, ["card", "<x>"]]) {
      const parsed = parseSession(session({ payment_method_types: types }));
      expect(parsed.status).toBe("open");
      if (types?.includes("<x>")) expect(parsed.paymentMethodTypes).toEqual(["card"]);
      else expect(parsed).not.toHaveProperty("url");
    }
    expect(isCardOnly(["card"])).toBe(true);
    expect(isCardOnly(["card", "link"])).toBe(false);
    expect(isCardOnly([])).toBe(false);
    expect(isCardOnly(undefined)).toBe(false);
  });

  it("complete but unpaid: pending while processing, failed when the PaymentIntent gave up", () => {
    const processing = { status: "processing", latest_charge: null };
    expect(parseSession(session({ status: "complete", payment_intent: processing })).status).toBe("pending");
    expect(parseSession(session({ status: "complete", payment_intent: { status: "requires_payment_method" } })).status).toBe("failed");
    expect(parseSession(session({ status: "complete", payment_intent: { status: "canceled" } })).status).toBe("failed");
  });

  it("no_payment_required: paid only for a 0 total (100 % coupon, Mail Club session), never thrown", () => {
    const free = parseSession(session({ status: "complete", payment_status: "no_payment_required", amount_total: 0, metadata: {} }));
    expect(free).toMatchObject({ status: "paid", amountCents: 0, orderId: null });
    // Not a 0 total: nothing proves it was paid.
    expect(parseSession(session({ status: "complete", payment_status: "no_payment_required" })).status).toBe("pending");
    expect(() => parseSession(session({ status: "complete", payment_status: "weird" }))).toThrow(StripeError);
  });

  it("reads the refunded amount from the expanded charge", () => {
    const refunded = session({ status: "complete", payment_status: "paid", payment_intent: { status: "succeeded", latest_charge: { amount_refunded: 500 } } });
    expect(parseSession(refunded)).toMatchObject({ status: "paid", refundedCents: 500 });
  });

  it("rejects malformed bodies", () => {
    expect(() => parseSession(null)).toThrow(StripeError);
    expect(() => parseSession(session({ id: "tr_x" }))).toThrow(StripeError);
    expect(() => parseSession(session({ amount_total: 12.5 }))).toThrow(StripeError);
    expect(() => parseSession(session({ status: "weird" }))).toThrow(StripeError);
  });

  it("a session without metadata has no order", () => {
    expect(parseSession(session({ metadata: {} })).orderId).toBeNull();
  });
});

describe("encodeForm", () => {
  it("uses Stripe's bracket notation", () => {
    const body = new URLSearchParams(encodeForm({ a: 1, list: ["card"], nested: { x: { y: "z" } }, skip: undefined }));
    expect(Object.fromEntries(body)).toEqual({ a: "1", "list[0]": "card", "nested[x][y]": "z" });
  });
});

describe("createStripeClient", () => {
  const input = {
    orderId: "ord_1",
    lines: [{ name: "Produit test", unitAmountCents: 1000, quantity: 1 }],
    shipping: { label: "Tarif test", amountCents: 200 },
    email: "client@example.test",
    successUrl: "https://shop.example.test/commande/retour?commande=ord_1",
    cancelUrl: "https://shop.example.test/commande",
    expiresAt: 1_800_000_000,
    idempotencyKey: "attempt-aaaaaaaaaaaa",
  };

  it("creates a hosted session with server lines, shipping, metadata and the idempotency key", async () => {
    const fetchImpl = vi.fn(async () => json(session()));
    const result = await createStripeClient(KEY, fetchImpl as unknown as typeof fetch).createCheckoutSession(input);
    expect(result.url).toBe("https://checkout.stripe.com/c/pay/cs_test_abc");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${STRIPE_API}/checkout/sessions`);
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("attempt-aaaaaaaaaaaa");
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    const form = Object.fromEntries(new URLSearchParams(String(init.body)));
    // Stripe refuses payment_method_types: methods come from the dashboard.
    expect(Object.keys(form).some((k) => k.startsWith("payment_method_types"))).toBe(false);
    // Card only, asked explicitly with its replacement.
    expect(Object.keys(form).filter((k) => k.startsWith("allowed_payment_method_types"))).toEqual(["allowed_payment_method_types[0]"]);
    expect(form["allowed_payment_method_types[0]"]).toBe("card");
    expect(form).toMatchObject({
      mode: "payment",
      client_reference_id: "ord_1",
      "line_items[0][price_data][currency]": "eur",
      "line_items[0][price_data][unit_amount]": "1000",
      "line_items[0][quantity]": "1",
      "shipping_options[0][shipping_rate_data][fixed_amount][amount]": "200",
      "metadata[orderId]": "ord_1",
      "payment_intent_data[metadata][orderId]": "ord_1",
      expires_at: "1800000000",
    });
  });

  it("re-reads a session with the charge expanded", async () => {
    const fetchImpl = vi.fn(async () => json(session()));
    await createStripeClient(KEY, fetchImpl as unknown as typeof fetch).getCheckoutSession("cs_test_abc");
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe(`${STRIPE_API}/checkout/sessions/cs_test_abc?expand[]=payment_intent.latest_charge`);
  });

  it("never calls Stripe with a malformed id", async () => {
    const fetchImpl = vi.fn();
    const client = createStripeClient(KEY, fetchImpl as unknown as typeof fetch);
    await expect(client.getCheckoutSession("../x")).rejects.toMatchObject({ category: "not_found" });
    expect(await client.findSessionIdByPaymentIntent("nope")).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("finds the session of a PaymentIntent", async () => {
    const fetchImpl = vi.fn(async () => json({ data: [{ id: "cs_test_abc" }] }));
    expect(await createStripeClient(KEY, fetchImpl as unknown as typeof fetch).findSessionIdByPaymentIntent("pi_123")).toBe("cs_test_abc");
  });

  it("maps HTTP and network errors to categories, never the raw message", async () => {
    const cases: [number, string][] = [
      [404, "not_found"],
      [401, "unauthorized"],
      [400, "invalid_request"],
      [409, "idempotency"],
      [429, "rate_limited"],
      [503, "unavailable"],
    ];
    for (const [status, category] of cases) {
      const client = createStripeClient(KEY, (async () => json({ error: { message: "secret detail" } }, status)) as unknown as typeof fetch);
      const error = await client.getCheckoutSession("cs_test_abc").catch((e: unknown) => e);
      expect(error).toMatchObject({ category, status });
      expect(String((error as Error).message)).not.toContain("secret detail");
    }
    const offline = createStripeClient(KEY, (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch);
    await expect(offline.getCheckoutSession("cs_test_abc")).rejects.toMatchObject({ category: "network" });
  });

  it("keeps Stripe error type/code/param identifiers, never the message or a value", async () => {
    const body = { error: { type: "invalid_request_error", code: "email_invalid", param: "customer_email", message: "Invalid email: someone@example.test" } };
    const client = createStripeClient(KEY, (async () => json(body, 400)) as unknown as typeof fetch);
    const error = (await client.getCheckoutSession("cs_test_abc").catch((e: unknown) => e)) as StripeError;
    expect(error.detail).toEqual({ type: "invalid_request_error", code: "email_invalid", param: "customer_email" });
    expect(JSON.stringify(error.detail)).not.toContain("example.test");
  });
});

describe("stripeErrorDetail", () => {
  it("drops fields that are not plain identifiers", () => {
    expect(stripeErrorDetail({ error: { type: "invalid_request_error", code: "a b <x>", param: "x".repeat(200) } })).toEqual({ type: "invalid_request_error", code: undefined, param: undefined });
    expect(stripeErrorDetail({ error: "nope" })).toBeUndefined();
    expect(stripeErrorDetail(null)).toBeUndefined();
  });

  it("maps the missing account name message to a fixed label", () => {
    const detail = stripeErrorDetail({ error: { type: "invalid_request_error", message: "In order to use Checkout, you must set an account or business name at https://dashboard.stripe.com/account." } });
    expect(detail).toEqual({ type: "invalid_request_error", code: "account_name_missing", param: undefined });
  });
});

describe("payment method configuration (Prêt à ouvrir)", () => {
  const pref = (available: boolean) => ({ available, display_preference: { overridable: null, preference: available ? "on" : "off", value: available ? "on" : "off" } });
  const config = (over: Record<string, unknown> = {}) => ({
    id: "pmc_default",
    object: "payment_method_configuration",
    active: true,
    is_default: true,
    livemode: false,
    name: "Default",
    parent: null,
    application: null,
    card: pref(true),
    link: pref(false),
    apple_pay: pref(true),
    google_pay: pref(true),
    bancontact: pref(false),
    ...over,
  });

  it("reads card and Link from the default configuration; card wallets are not a problem", () => {
    expect(parsePaymentMethodSettings({ data: [config()] })).toEqual({ card: true, link: false, others: [] });
    expect(parsePaymentMethodSettings({ data: [config({ link: pref(true), bancontact: pref(true) })] })).toEqual({ card: true, link: true, others: ["bancontact"] });
  });

  it("uses the account's own default, active configuration only", () => {
    const other = config({ id: "pmc_other", is_default: false, link: pref(true) });
    const inactive = config({ id: "pmc_old", active: false, link: pref(true) });
    const child = config({ id: "pmc_child", parent: "pmc_platform", link: pref(true) });
    expect(parsePaymentMethodSettings({ data: [other, inactive, child, config()] })?.link).toBe(false);
    expect(parsePaymentMethodSettings({ data: [other] })).toBeNull();
    expect(parsePaymentMethodSettings({})).toBeNull();
    expect(parsePaymentMethodSettings(null)).toBeNull();
  });

  it("only reads (GET) and turns errors into a category", async () => {
    const calls: unknown[][] = [];
    const ok = await readPaymentMethodSettings(async (...args) => (calls.push(args), { data: [config()] }), "test");
    expect(ok).toEqual({ status: "read", mode: "test", settings: { card: true, link: false, others: [] } });
    expect(calls).toEqual([["/payment_method_configurations?limit=100"]]);
    const denied = await readPaymentMethodSettings(async () => {
      throw new StripeError("unauthorized", 403);
    }, "live");
    expect(denied).toEqual({ status: "unreadable", category: "unauthorized" });
    expect(await readPaymentMethodSettings(async () => ({ data: [] }), "live")).toEqual({ status: "unreadable", category: "bad_response" });
  });
});
