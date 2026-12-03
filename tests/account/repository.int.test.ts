import { beforeEach, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import {
  addAddress,
  AddressLimitError,
  createDataRequest,
  exportUserData,
  getOrderForCustomer,
  listAddresses,
  listDataRequests,
  listOrders,
  listOwnDataRequests,
  markDataRequestDone,
} from "@/lib/account/repository";
import { adminDb } from "@/lib/firebase/admin-db";
import { saveAccountCart } from "@/lib/cart/account-cart";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { FirestoreRateLimitStore } from "@/lib/security/firestore-rate-limit-store";

const host = () => process.env.FIRESTORE_EMULATOR_HOST;

beforeEach(async () => {
  await fetch(`http://${host()}/emulator/v1/projects/demo-dourya/databases/(default)/documents`, { method: "DELETE" });
  const orders = adminDb().collection("orders");
  await orders.doc("o-alice").set({ customerUid: "alice", status: "paid", totalCents: 1500, items: [], createdAt: Timestamp.now() });
  await orders.doc("o-bob").set({ customerUid: "bob", status: "paid", totalCents: 900, items: [], createdAt: Timestamp.now() });
});

const address = { label: "", fullName: "Alice Martin", line1: "1 rue de la Paix", line2: "", postalCode: "75002", city: "Paris", country: "FR" };

describe("orders: a customer sees only her own", () => {
  it("lists only her orders", async () => {
    expect((await listOrders("alice")).map((o) => o.id)).toEqual(["o-alice"]);
  });

  it("reading another customer's order returns nothing (the page answers 404)", async () => {
    expect(await getOrderForCustomer("alice", "o-bob")).toBeNull();
    expect(await getOrderForCustomer("alice", "inexistante")).toBeNull();
    expect((await getOrderForCustomer("alice", "o-alice"))?.id).toBe("o-alice");
  });

  it("the export contains only the user's data", async () => {
    const data = await exportUserData("alice", "alice@example.test");
    expect(data.orders.map((o) => o.id)).toEqual(["o-alice"]);
    expect(JSON.stringify(data)).not.toContain("o-bob");
  });

  it("the export carries the account cart, only the user's, without the sync fields", async () => {
    await saveAccountCart("alice", [{ productId: "sticker-a", variantId: "v1", quantity: 2 }]);
    await saveAccountCart("bob", [{ productId: "sticker-bob", variantId: "v1", quantity: 1 }]);
    const data = await exportUserData("alice", "alice@example.test");
    expect(data.cart).toEqual([{ productId: "sticker-a", variantId: "v1", quantity: 2 }]);
    expect(JSON.stringify(data)).not.toContain("sticker-bob");
    expect(JSON.stringify(data.cart)).not.toMatch(/mergeIds|"rev"/);
  });

  it("the export carries the Mail Club subscription and packs with their address, only the user's", async () => {
    const shipping = { name: "Alice Martin", line1: "1 rue de la Paix", postalCode: "75002", city: "Paris", country: "FR" };
    const db = adminDb();
    await db.collection("subscriptions").doc("sub_alice").set({ uid: "alice", status: "active", cancelAtPeriodEnd: false, priceCents: 1195, shipping, livemode: false, createdAt: Timestamp.now() });
    await db.collection("subscriptions").doc("sub_bob").set({ uid: "bob", status: "active", shipping: { ...shipping, name: "Bob" }, livemode: false });
    await db.collection("mailClubDeliveries").doc("in_alice").set({ uid: "alice", subscriptionId: "sub_alice", amountCents: 1195, shipping, status: "to_send", livemode: false });
    await db.collection("mailClubDeliveries").doc("in_bob").set({ uid: "bob", subscriptionId: "sub_bob", amountCents: 1195, status: "to_send", livemode: false });
    // Address validated before a payment that was abandoned: no subscription, still exported.
    await db.collection("mailClubAddresses").doc("cus_alice").set({ uid: "alice", shipping, livemode: false, createdAt: Timestamp.now() });
    await db.collection("mailClubAddresses").doc("cus_bob").set({ uid: "bob", shipping: { ...shipping, name: "Bob" }, livemode: false, createdAt: Timestamp.now() });

    const data = await exportUserData("alice", "alice@example.test");
    expect(data.mailClub.validatedAddresses).toEqual([expect.objectContaining({ customerId: "cus_alice", shipping, test: true })]);
    expect(data.mailClub.subscriptions).toEqual([expect.objectContaining({ id: "sub_alice", status: "active", shipping })]);
    expect(data.mailClub.packs).toEqual([expect.objectContaining({ id: "in_alice", subscriptionId: "sub_alice", shipping })]);
    expect(JSON.stringify(data)).not.toContain("bob");
  });

  it("the export carries the whole Mail Club history, beyond the account page limits", async () => {
    const db = adminDb();
    const batch = db.batch();
    for (let i = 0; i < 25; i++) batch.set(db.collection("subscriptions").doc(`sub_${i}`), { uid: "alice", status: "canceled", livemode: false });
    for (let i = 0; i < 105; i++) batch.set(db.collection("mailClubDeliveries").doc(`in_${i}`), { uid: "alice", subscriptionId: "sub_0", amountCents: 1195, status: "sent", livemode: false });
    await batch.commit();

    const data = await exportUserData("alice", "alice@example.test");
    expect(data.mailClub.subscriptions).toHaveLength(25);
    expect(data.mailClub.packs).toHaveLength(105);
  });
});

describe("addresses", () => {
  it("stops at the configured maximum", async () => {
    for (let i = 0; i < 5; i++) await addAddress("alice", address);
    await expect(addAddress("alice", address)).rejects.toBeInstanceOf(AddressLimitError);
    expect(await listAddresses("alice")).toHaveLength(5);
    expect(await listAddresses("bob")).toHaveLength(0);
  });
});

describe("GDPR requests", () => {
  it("one pending request per type, handled by an admin", async () => {
    expect(await createDataRequest("alice", "alice@example.test", "deletion")).toBe("created");
    expect(await createDataRequest("alice", "alice@example.test", "deletion")).toBe("already_pending");
    expect(await listOwnDataRequests("bob")).toHaveLength(0);

    const [request] = await listDataRequests();
    expect(await markDataRequestDone(request.id, "admin-uid")).toBe(true);
    expect((await listOwnDataRequests("alice"))[0].status).toBe("done");
    expect(await createDataRequest("alice", "alice@example.test", "deletion")).toBe("created");
  });
});

describe("rate limit in Firestore", () => {
  it("counts per key and refuses past the limit", async () => {
    const store = new FirestoreRateLimitStore();
    const rule = { limit: 2, windowMs: 60_000 };
    const now = Date.now();
    expect((await checkRateLimit(store, "session:customer", "ip-1", rule, now)).allowed).toBe(true);
    expect((await checkRateLimit(store, "session:customer", "ip-1", rule, now)).allowed).toBe(true);
    expect((await checkRateLimit(store, "session:customer", "ip-1", rule, now)).allowed).toBe(false);
    expect((await checkRateLimit(store, "session:customer", "ip-2", rule, now)).allowed).toBe(true);
    // The stored key is hashed: no IP in clear.
    const ids = (await adminDb().collection("rateLimits").get()).docs.map((d) => d.id);
    expect(ids.every((id) => /^[a-f0-9]{64}$/.test(id))).toBe(true);
  });
});
