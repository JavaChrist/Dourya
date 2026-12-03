import { beforeEach, describe, expect, it } from "vitest";
import { exportUserData } from "@/lib/account/repository";
import { deleteAccountCart, getAccountCart, mergeGuestCart, saveAccountCart } from "@/lib/cart/account-cart";

const host = () => process.env.FIRESTORE_EMULATOR_HOST;
const line = (productId: string, quantity: number) => ({ productId, variantId: "v1", quantity });

beforeEach(async () => {
  await fetch(`http://${host()}/emulator/v1/projects/demo-dourya/databases/(default)/documents`, { method: "DELETE" });
});

describe("account cart (users/{uid}/cart/current)", () => {
  it("each account has its own cart", async () => {
    await saveAccountCart("alice", [line("a", 2)]);
    await saveAccountCart("bob", [line("b", 1)]);
    expect(await getAccountCart("alice")).toEqual([line("a", 2)]);
    expect(await getAccountCart("bob")).toEqual([line("b", 1)]);
    expect(await getAccountCart("carol")).toEqual([]);
  });

  it("drops anything that is not an id, a variant, a quantity or a personalisation (prices included)", async () => {
    await saveAccountCart("alice", [{ ...line("a", 1), priceCents: 1 }, { productId: "../x" }]);
    expect(await getAccountCart("alice")).toEqual([line("a", 1)]);
  });

  it("merges a guest cart once, even if the merge is sent twice (two tabs, retry)", async () => {
    await saveAccountCart("alice", [line("a", 1)]);
    const [first, second] = await Promise.all([
      mergeGuestCart("alice", [line("a", 3), line("b", 1)], "guest-version-1"),
      mergeGuestCart("alice", [line("a", 3), line("b", 1)], "guest-version-1"),
    ]);
    expect(first).toEqual([line("a", 3), line("b", 1)]);
    expect(second).toEqual(first);
    expect(await mergeGuestCart("alice", [line("a", 3), line("b", 1)], "guest-version-1")).toEqual(first);
    expect(await getAccountCart("alice")).toEqual([line("a", 3), line("b", 1)]);
  });

  it("a later save keeps the merge history (an old guest version is not merged again)", async () => {
    await mergeGuestCart("alice", [line("a", 2)], "guest-version-1");
    await saveAccountCart("alice", []);
    expect(await mergeGuestCart("alice", [line("a", 2)], "guest-version-1")).toEqual([]);
  });

  it("is part of the GDPR export and is removed with the account", async () => {
    await saveAccountCart("alice", [line("a", 2)]);
    await saveAccountCart("bob", [line("b", 1)]);
    const data = await exportUserData("alice", "alice@example.test");
    expect(data.cart).toEqual([line("a", 2)]);
    expect(JSON.stringify(data)).not.toContain('"b"');
    await deleteAccountCart("alice");
    expect(await getAccountCart("alice")).toEqual([]);
  });
});
