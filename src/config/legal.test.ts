import { describe, expect, it } from "vitest";
import { formattedSiren } from "./legal";

describe("formattedSiren", () => {
  it("groups a 9-digit SIREN by three", () => {
    expect(formattedSiren("123456789")).toBe("123 456 789");
    expect(formattedSiren("123 456 789")).toBe("123 456 789");
  });

  it("returns null while the SIREN is missing or malformed", () => {
    expect(formattedSiren("")).toBeNull();
    expect(formattedSiren("12345678")).toBeNull();
    expect(formattedSiren("12345678A")).toBeNull();
  });
});
