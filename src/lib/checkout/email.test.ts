import { describe, expect, it } from "vitest";
import { checkoutEmail } from "./email";

describe("e-mail of an order", () => {
  it("signed-in customer: always the account e-mail, the form value is ignored", () => {
    expect(checkoutEmail("autre@example.test", { uid: "u1", email: "Compte@Example.test" })).toBe("compte@example.test");
    expect(checkoutEmail(undefined, { uid: "u1", email: "compte@example.test" })).toBe("compte@example.test");
  });

  it("guest: the typed e-mail, trimmed and lower-cased", () => {
    expect(checkoutEmail(" Invite@Example.test ", null)).toBe("invite@example.test");
    expect(checkoutEmail(42, null)).toBe("");
  });

  it("an account without e-mail falls back to the form (still validated afterwards)", () => {
    expect(checkoutEmail("saisi@example.test", { uid: "u1", email: "" })).toBe("saisi@example.test");
  });
});
