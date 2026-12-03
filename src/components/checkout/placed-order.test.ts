import { beforeEach, describe, expect, it } from "vitest";
import { rememberPlacedOrder, takePlacedOrder } from "./placed-order";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
});

describe("placed order (cart emptied after payment)", () => {
  it("gives the paid lines once, only for the order this tab placed", () => {
    rememberPlacedOrder("order-1", ["p1:v1", "p2:v1"]);
    expect(takePlacedOrder("someone-else")).toBeNull();
    expect(takePlacedOrder("order-1")).toEqual(["p1:v1", "p2:v1"]);
    expect(takePlacedOrder("order-1")).toBeNull(); // a reload of the confirmation page changes nothing
  });

  it("does nothing without a placed order or with corrupted storage", () => {
    expect(takePlacedOrder("order-1")).toBeNull();
    sessionStorage.setItem("dourya.checkout.placed", "{oops");
    expect(takePlacedOrder("order-1")).toBeNull();
  });
});
