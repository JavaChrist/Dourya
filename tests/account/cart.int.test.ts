import { beforeEach, describe, expect, it } from "vitest";
import { exportUserData } from "@/lib/account/repository";
import { deleteAccountCart, getAccountCart, getAccountCartState, mergeGuestCart, saveAccountCart } from "@/lib/cart/account-cart";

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
    expect(first.items).toEqual([line("a", 3), line("b", 1)]);
    expect(second).toEqual(first);
    expect(await mergeGuestCart("alice", [line("a", 3), line("b", 1)], "guest-version-1")).toEqual(first);
    expect(first.rev).toBe(2);
    expect(await getAccountCart("alice")).toEqual([line("a", 3), line("b", 1)]);
  });

  it("a later save keeps the merge history (an old guest version is not merged again)", async () => {
    await mergeGuestCart("alice", [line("a", 2)], "guest-version-1");
    await saveAccountCart("alice", []);
    expect((await mergeGuestCart("alice", [line("a", 2)], "guest-version-1")).items).toEqual([]);
  });

  it("refuses a save made on an older revision and returns the current cart", async () => {
    const tabA = await getAccountCartState("alice");
    const tabB = await getAccountCartState("alice");
    const saved = await saveAccountCart("alice", [line("a", 1)], tabA.rev);
    expect(saved).toEqual({ saved: true, items: [line("a", 1)], rev: tabA.rev + 1 });
    const late = await saveAccountCart("alice", [line("b", 1)], tabB.rev);
    expect(late).toEqual({ saved: false, items: [line("a", 1)], rev: saved.rev });
    expect(await getAccountCart("alice")).toEqual([line("a", 1)]);
    // Two saves on the same revision at the same time: exactly one wins.
    const both = await Promise.all([saveAccountCart("alice", [line("c", 1)], saved.rev), saveAccountCart("alice", [line("d", 1)], saved.rev)]);
    expect(both.filter((r) => r.saved)).toHaveLength(1);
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
