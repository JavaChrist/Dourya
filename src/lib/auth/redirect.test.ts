import { describe, expect, it } from "vitest";
import { postSignInPath, safeNext, signInNext } from "./redirect";

describe("safeNext (open redirect protection)", () => {
  it("keeps a same-site relative path", () => {
    expect(safeNext("/mon-compte/adresses")).toBe("/mon-compte/adresses");
    expect(safeNext("/mon-compte?onglet=1#x")).toBe("/mon-compte?onglet=1#x");
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "\\\\evil", "javascript:alert(1)", "mon-compte", "", "/\u0000x", "/a\\b"])(
    "rejects %j",
    (value) => expect(safeNext(value)).toBe("/"),
  );
  it("falls back on null and very long values", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext("/" + "a".repeat(600))).toBe("/");
  });
});

describe("signInNext (which page to come back to)", () => {
  it("drops the bare account entry: the customer lands on the home page", () => {
    expect(signInNext("/mon-compte")).toBeNull();
    expect(signInNext("/mon-compte/")).toBeNull();
  });
  it("keeps deeper pages", () => {
    expect(signInNext("/mon-compte/commandes/abc")).toBe("/mon-compte/commandes/abc");
    expect(signInNext("/mon-compte/abonnement")).toBe("/mon-compte/abonnement");
    expect(signInNext("/mon-compte?onglet=1")).toBe("/mon-compte?onglet=1");
  });
});

describe("postSignInPath (admin recognised by its role)", () => {
  it("customer: the safe next path, the home page by default", () => {
    expect(postSignInPath("customer")).toBe("/");
    expect(postSignInPath("customer", "")).toBe("/");
    expect(postSignInPath("customer", "/panier")).toBe("/panier");
    expect(postSignInPath("customer", "/mon-compte/commandes")).toBe("/mon-compte/commandes");
    expect(postSignInPath("customer", "/infos/mail-club")).toBe("/infos/mail-club");
    expect(postSignInPath("customer", "https://evil.test")).toBe("/");
    expect(postSignInPath("customer", "//evil.test")).toBe("/");
  });

  it("admin from the normal page: /admin, or the admin page asked for", () => {
    expect(postSignInPath("admin")).toBe("/admin");
    expect(postSignInPath("admin", "/mon-compte")).toBe("/admin");
    expect(postSignInPath("admin", "/admin/catalogue")).toBe("/admin/catalogue");
    expect(postSignInPath("admin", "/administrateur")).toBe("/admin");
    expect(postSignInPath("admin", "//evil.test")).toBe("/admin");
  });

  it("admin from the admin page: same rule", () => {
    expect(postSignInPath("admin")).toBe("/admin");
    expect(postSignInPath("admin", "/admin/catalogue")).toBe("/admin/catalogue");
  });
});
