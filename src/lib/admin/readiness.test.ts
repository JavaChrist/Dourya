import { describe, expect, it } from "vitest";
import { product, variant } from "@/test/factories";
import { isReady, readinessChecks, type ReadinessInput } from "./readiness";

const ready: ReadinessInput = {
  vercelEnv: "production",
  keyMode: "live",
  webhookSecretSet: true,
  paymentMethods: { status: "read", mode: "live", settings: { card: true, link: false, others: [] } },
  email: { mode: "resend", missing: [] },
  allowLive: true,
  checkoutEnabled: true,
  mailClubLiveEnabled: false,
  taxConfirmed: true,
  shipping: { zones: [{ code: "FR", name: "France", enabled: true }, { code: "BE", name: "Belgique", enabled: false }], flatRateCents: 350 },
  listed: [product()],
  databaseId: undefined,
  siteOrigin: "https://dourya.fr",
  productionOrigin: "https://dourya.fr",
  sirenSet: true,
};

const check = (input: ReadinessInput, id: string) => readinessChecks(input).find((c) => c.id === id)!;

describe("readinessChecks", () => {
  it("is ready when every required check passes (the Mail Club is optional)", () => {
    const checks = readinessChecks(ready);
    expect(checks.filter((c) => c.required).every((c) => c.ok)).toBe(true);
    expect(check(ready, "mail_club").ok).toBe(false);
    expect(isReady(checks)).toBe(true);
  });

  it("matches today's state: test key, switches off, nothing for sale", () => {
    const today: ReadinessInput = {
      ...ready,
      keyMode: "test",
      paymentMethods: { status: "read", mode: "test", settings: { card: true, link: true, others: [] } },
      allowLive: false,
      checkoutEnabled: false,
      taxConfirmed: false,
      listed: [product({ isDemo: true })],
      sirenSet: false,
    };
    const failed = readinessChecks(today).filter((c) => !c.ok).map((c) => c.id);
    expect(failed).toEqual(["stripe_key", "payment_methods", "tax", "products", "demo", "siren", "allow_live", "checkout", "mail_club"]);
    expect(isReady(readinessChecks(today))).toBe(false);
  });

  it("requires the card on and Link off in the Stripe payment method configuration", () => {
    const pm = (paymentMethods: ReadinessInput["paymentMethods"]) => check({ ...ready, paymentMethods }, "payment_methods");
    expect(pm(ready.paymentMethods)).toMatchObject({ ok: true, required: true, detail: "Compte live : carte activée ; Link désactivé." });
    const link = pm({ status: "read", mode: "test", settings: { card: true, link: true, others: [] } });
    expect(link.ok).toBe(false);
    expect(link.detail).toContain("Compte test");
    expect(link.detail).toContain("Link activé");
    expect(pm({ status: "read", mode: "live", settings: { card: false, link: false, others: [] } }).ok).toBe(false);
    // Other methods are filtered by allowed_payment_method_types: named, not blocking.
    const others = pm({ status: "read", mode: "live", settings: { card: true, link: false, others: ["bancontact"] } });
    expect(others.ok).toBe(true);
    expect(others.detail).toContain("bancontact");
    expect(pm({ status: "no_key" })).toMatchObject({ ok: false });
    expect(pm({ status: "unreadable", category: "unauthorized" }).detail).toContain("clé restreinte");
    expect(isReady(readinessChecks({ ...ready, paymentMethods: { status: "unreadable", category: "network" } }))).toBe(false);
  });

  it("names the missing e-mail variables, never a value", () => {
    const c = check({ ...ready, email: { mode: "resend", missing: ["EMAIL_FROM", "RESEND_API_KEY"] } }, "email");
    expect(c.ok).toBe(false);
    expect(c.detail).toBe("Variables manquantes : EMAIL_FROM, RESEND_API_KEY.");
    expect(check({ ...ready, email: { mode: "firebase", missing: [] } }, "email").detail).toContain("firebase");
  });

  it("checks the flat rate and that a delivery zone is open", () => {
    const ok = check(ready, "shipping");
    expect(ok.ok).toBe(true);
    expect(ok.detail).toMatch(/^Forfait : 3,50\s€ par commande\. Livraison : FR\.$/);
    expect(check({ ...ready, shipping: { ...ready.shipping, flatRateCents: 0 } }, "shipping").ok).toBe(false);
    const closed = check({ ...ready, shipping: { ...ready.shipping, zones: ready.shipping.zones.map((z) => ({ ...z, enabled: false })) } }, "shipping");
    expect(closed.ok).toBe(false);
    expect(closed.detail).toContain("Aucune zone de livraison ouverte.");
  });

  it("counts only real products with a price and stock (or made to order)", () => {
    const listed = [
      product({ id: "a", variants: [variant({ stockMode: "stocked", stock: 0 })] }),
      product({ id: "b", variants: [variant({ priceCents: null })] }),
      product({ id: "c", variants: [variant({ active: false })] }),
    ];
    expect(check({ ...ready, listed }, "products").ok).toBe(false);
    expect(check({ ...ready, listed: [...listed, product({ id: "d", variants: [variant({ stockMode: "stocked", stock: 3 })] })] }, "products").ok).toBe(true);
  });

  it("blocks the opening while the SIREN is missing", () => {
    expect(check({ ...ready, sirenSet: false }, "siren")).toMatchObject({ ok: false, required: true });
    expect(isReady(readinessChecks({ ...ready, sirenSet: false }))).toBe(false);
  });

  it("refuses a preview, the test database and another site address", () => {
    expect(check({ ...ready, vercelEnv: "preview" }, "deployment").ok).toBe(false);
    expect(check({ ...ready, vercelEnv: undefined }, "deployment").detail).toContain("absent");
    expect(check({ ...ready, databaseId: "dourya-test" }, "database").ok).toBe(false);
    expect(check({ ...ready, siteOrigin: "http://localhost:3000" }, "site").ok).toBe(false);
    expect(check({ ...ready, keyMode: null }, "stripe_key").detail).toBe("Aucune clé valide.");
    expect(check({ ...ready, keyMode: null, keyIssue: "publishable" }, "stripe_key").detail).toBe("Aucune clé valide : clé publiable (pk_) au lieu de la clé secrète (sk_).");
  });
});
