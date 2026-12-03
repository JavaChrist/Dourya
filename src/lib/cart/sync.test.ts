import { describe, expect, it } from "vitest";
import { applyGuestMerge, isMergeId, MERGE_HISTORY, parseStoredCart, type StoredCart } from "./sync";

const line = (productId: string, quantity: number) => ({ productId, variantId: "v1", quantity });

describe("account cart sync", () => {
  it("merges a guest cart once: the same mergeId applied twice changes nothing", () => {
    const first = applyGuestMerge({ items: [line("a", 1)], mergeIds: [] }, [line("a", 3), line("b", 1)], "merge-0001");
    expect(first.applied).toBe(true);
    expect(first.items).toEqual([line("a", 3), line("b", 1)]);
    const again = applyGuestMerge(first, [line("a", 3), line("b", 1), line("c", 2)], "merge-0001");
    expect(again.applied).toBe(false);
    expect(again.items).toEqual(first.items);
  });

  it("keeps the highest quantity of a shared line, never the sum", () => {
    const merged = applyGuestMerge({ items: [line("a", 4)], mergeIds: [] }, [line("a", 2)], "merge-0002");
    expect(merged.items).toEqual([line("a", 4)]);
  });

  it("remembers only the last merges", () => {
    let state: StoredCart = { items: [], mergeIds: [] };
    for (let i = 0; i < MERGE_HISTORY + 5; i++) state = applyGuestMerge(state, [], `merge-${String(i).padStart(4, "0")}`);
    expect(state.mergeIds).toHaveLength(MERGE_HISTORY);
    expect(state.mergeIds.at(-1)).toBe(`merge-${String(MERGE_HISTORY + 4).padStart(4, "0")}`);
  });

  it("reads untrusted stored data safely", () => {
    expect(parseStoredCart(undefined)).toEqual({ items: [], mergeIds: [] });
    expect(parseStoredCart({ items: [line("a", 1), { productId: "x" }, { ...line("b", 1), priceCents: 1 }], mergeIds: ["ok-merge-1", "<bad>", 3] })).toEqual({
      items: [line("a", 1), line("b", 1)],
      mergeIds: ["ok-merge-1"],
    });
  });

  it("accepts only short random-looking merge ids", () => {
    expect(isMergeId("abcd1234")).toBe(true);
    expect(isMergeId("short")).toBe(false);
    expect(isMergeId("a/b/c/d/e/f")).toBe(false);
    expect(isMergeId("x".repeat(65))).toBe(false);
  });
});
