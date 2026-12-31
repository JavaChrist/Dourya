import { describe, expect, it } from "vitest";
import {
  HOME_CONTENT_LIMITS,
  isInternalHref,
  parseStoredBanner,
  parseStoredMailClub,
  toPromoMessages,
  validateHomeContent,
  type HomeBannerInput,
  type HomeMailClubInput,
} from "./content";

const message = (patch: Partial<HomeBannerInput> = {}): HomeBannerInput => ({
  id: "m1",
  text: "Bienvenue dans la boutique DOURYA",
  href: "/categories/prints",
  active: true,
  ...patch,
});

const club = (patch: Partial<HomeMailClubInput> = {}): HomeMailClubInput => ({
  eyebrow: "MAIL CLUB",
  title: "Le Mail Club DOURYA",
  description: "Un pack surprise différent chaque mois.",
  ctaLabel: "Découvrir le Mail Club",
  ctaHref: "/infos/mail-club",
  ...patch,
});

describe("isInternalHref", () => {
  it("accepts a site path and refuses an external or protocol-relative URL", () => {
    expect(isInternalHref("/infos/mail-club")).toBe(true);
    expect(isInternalHref("/categories/stickers")).toBe(true);
    expect(isInternalHref("https://example.com")).toBe(false);
    expect(isInternalHref("//example.com")).toBe(false);
    expect(isInternalHref("javascript:alert(1)")).toBe(false);
    expect(isInternalHref("/foo bar")).toBe(false);
  });
});

describe("validateHomeContent", () => {
  it("returns trimmed banner messages and Mail Club copy", () => {
    const res = validateHomeContent({
      banner: [message({ text: "  Découvrez les stickers  ", href: "  /categories/stickers  " }), message({ id: "m2", href: "", active: false })],
      mailClub: club({ title: "  Le Mail Club  " }),
    });
    expect(res).toEqual({
      ok: true,
      banner: [
        { id: "m1", text: "Découvrez les stickers", href: "/categories/stickers", active: true },
        { id: "m2", text: "Bienvenue dans la boutique DOURYA", href: "", active: false },
      ],
      mailClub: { ...club(), title: "Le Mail Club" },
    });
  });

  it("flags empty text, an external link, a missing Mail Club field and too many messages", () => {
    const bad = validateHomeContent({
      banner: [message({ text: "", href: "https://example.com" })],
      mailClub: club({ title: "", ctaHref: "//evil.test" }),
    });
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors["m1.text"]).toBe("Le texte est obligatoire.");
    expect(bad.errors["m1.href"]).toMatch(/chemin du site/);
    expect(bad.errors["mailClub.title"]).toBe("Le titre est obligatoire.");
    expect(bad.errors["mailClub.ctaHref"]).toMatch(/chemin du site/);

    const many = Array.from({ length: HOME_CONTENT_LIMITS.messages + 1 }, (_, i) => message({ id: `m${i}` }));
    expect(validateHomeContent({ banner: many, mailClub: club() })).toMatchObject({ ok: false, errors: { banner: `${HOME_CONTENT_LIMITS.messages} messages au maximum.` } });
  });

  it("accepts an empty banner (the yellow strip is then hidden)", () => {
    expect(validateHomeContent({ banner: [], mailClub: club() })).toMatchObject({ ok: true, banner: [] });
  });

  it("keeps a catalogue photo and drops an unknown or undescribed one", () => {
    const images = new Map([["/images/products/prints/print-gros-dodo/01.webp", { width: 780, height: 780 }]]);
    const ok = validateHomeContent(
      { banner: [message()], mailClub: { ...club(), image: { src: "/images/products/prints/print-gros-dodo/01.webp", alt: "Print Gros Dodo", width: 1, height: 1 } } },
      images,
    );
    expect(ok).toMatchObject({ ok: true, mailClub: { image: { src: "/images/products/prints/print-gros-dodo/01.webp", alt: "Print Gros Dodo", width: 780, height: 780 } } });
    expect(validateHomeContent({ banner: [message()], mailClub: club() }, images)).toMatchObject({ ok: true, mailClub: club() });
    const bad = validateHomeContent({ banner: [message()], mailClub: { ...club(), image: { src: "https://example.com/x.webp", alt: "", width: 10, height: 10 } } }, images);
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors["mailClub.image"]).toMatch(/n'existe plus/);
    expect(bad.errors["mailClub.imageAlt"]).toMatch(/Décrivez/);
  });
});

describe("parseStoredBanner and parseStoredMailClub", () => {
  it("reads valid fields and drops a malformed message", () => {
    expect(
      parseStoredBanner({
        banner: { messages: [message(), { ...message(), id: "m2", href: "https://example.com" }, "junk"] },
      }),
    ).toEqual([message()]);
    expect(parseStoredMailClub({ mailClub: club() })).toEqual(club());
    expect(
      parseStoredMailClub({
        mailClub: { ...club(), image: { src: "/images/products/prints/print-gros-dodo/01.webp", alt: "Print", width: 780, height: 780 } },
      }),
    ).toEqual({ ...club(), image: { src: "/images/products/prints/print-gros-dodo/01.webp", alt: "Print", width: 780, height: 780 } });
    expect(parseStoredMailClub({ mailClub: { ...club(), image: { src: "https://example.com/x.webp", alt: "x", width: 10, height: 10 } } })).toEqual(club());
  });

  it("returns null when the field is missing so home.ts is kept", () => {
    expect(parseStoredBanner({ hero: [] })).toBeNull();
    expect(parseStoredMailClub({ hero: [] })).toBeNull();
    expect(parseStoredMailClub({ mailClub: { title: "x" } })).toBeNull();
  });
});

describe("toPromoMessages", () => {
  it("keeps only the active messages, in order, with an optional link", () => {
    expect(toPromoMessages([message({ id: "m2", active: false }), message({ href: "" })])).toEqual([{ id: "m1", text: "Bienvenue dans la boutique DOURYA" }]);
  });
});
