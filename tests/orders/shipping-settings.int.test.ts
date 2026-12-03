import { beforeEach, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin-db";
import { getShippingSettings, saveShippingSettings, shippingSettingsUpdatedAt } from "@/lib/orders/repository";

// Emulators only: no real setting is read or written.
const host = () => process.env.FIRESTORE_EMULATOR_HOST;
const doc = () => adminDb().collection("settings").doc("shipping");
beforeEach(async () => {
  await fetch(`http://${host()}/emulator/v1/projects/demo-dourya/databases/(default)/documents`, { method: "DELETE" });
});

describe("shipping settings (flat rate)", () => {
  it("defaults to 3,50 € and France open when nothing is saved", async () => {
    const s = await getShippingSettings();
    expect(s.flatRateCents).toBe(350);
    expect(s.zones.filter((z) => z.enabled).map((z) => z.code)).toEqual(["FR"]);
    expect(await shippingSettingsUpdatedAt()).toBeNull();
  });

  it("saves the amount, reads it back, records who and when", async () => {
    await saveShippingSettings(490, "admin-test", new Date("2026-12-03T10:00:00Z"));
    expect((await getShippingSettings()).flatRateCents).toBe(490);
    expect(await shippingSettingsUpdatedAt()).toBe("2026-12-03T10:00:00.000Z");
    expect((await doc().get()).get("updatedBy")).toBe("admin-test");
  });

  it("migrates without deleting: the former grid stays in the document and is ignored", async () => {
    const legacy = {
      zones: [{ code: "FR", name: "France", enabled: false }, { code: "BE", name: "Belgique", enabled: true }],
      rates: [{ id: "old", enabled: true, zone: "FR", priceCents: 999 }],
      freeShippingThresholdCents: 4000,
    };
    await doc().set(legacy);
    // No flat rate saved yet: the default applies, zones come from the config.
    const before = await getShippingSettings();
    expect(before.flatRateCents).toBe(350);
    expect(before.zones.filter((z) => z.enabled).map((z) => z.code)).toEqual(["FR"]);
    await saveShippingSettings(400, "admin-test");
    const data = (await doc().get()).data();
    expect(data).toMatchObject({ ...legacy, flatRateCents: 400 });
    expect((await getShippingSettings()).flatRateCents).toBe(400);
  });

  it("falls back to the default when the stored amount is invalid", async () => {
    for (const bad of [0, -5, 3.5, 100_000, "350", null]) {
      await doc().set({ flatRateCents: bad });
      expect((await getShippingSettings()).flatRateCents).toBe(350);
    }
  });

  it("refuses an invalid amount and stores nothing", async () => {
    for (const bad of [0, -1, 1.5, 10_001]) await expect(saveShippingSettings(bad, "admin-test")).rejects.toThrow("invalid_flat_rate");
    expect((await doc().get()).exists).toBe(false);
  });
});
