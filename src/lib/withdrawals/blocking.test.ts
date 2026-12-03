import { describe, expect, it } from "vitest";
import { PACK_STATE_LABEL, canMarkPackSent, orderShippingBlocked, packState } from "./blocking";

describe("Mail Club pack after a withdrawal", () => {
  it("a resignation (no withdrawal) changes nothing: the pack is still to post", () => {
    expect(packState("to_send", null)).toBe("to_send");
    expect(canMarkPackSent("to_send", null)).toBe(true);
    expect(PACK_STATE_LABEL[packState("to_send", null)]).toBe("En préparation");
  });

  it("a withdrawal received blocks the pack, refund pending", () => {
    expect(packState("to_send", "received")).toBe("withdrawn_pending");
    expect(PACK_STATE_LABEL.withdrawn_pending).toBe("Rétractation — remboursement en attente");
    expect(canMarkPackSent("to_send", "received")).toBe(false);
  });

  it("once refunded the pack reads « Remboursé », and stays blocked", () => {
    expect(packState("to_send", "refunded")).toBe("withdrawn_refunded");
    expect(PACK_STATE_LABEL.withdrawn_refunded).toBe("Remboursé");
    expect(canMarkPackSent("to_send", "refunded")).toBe(false);
    expect(canMarkPackSent("to_send", "closed")).toBe(false);
  });

  it("a pack already posted keeps its history", () => {
    expect(packState("sent", "received")).toBe("sent");
    expect(packState("sent", "refunded")).toBe("sent");
    expect(canMarkPackSent("sent", null)).toBe(false);
  });
});

describe("shop order after a withdrawal", () => {
  it("only an open withdrawal stops the shipping", () => {
    expect(orderShippingBlocked(null)).toBe(false);
    expect(orderShippingBlocked("received")).toBe(true);
    expect(orderShippingBlocked("refunded")).toBe(false);
    expect(orderShippingBlocked("closed")).toBe(false);
  });
});
