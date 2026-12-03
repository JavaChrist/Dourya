import { describe, expect, it } from "vitest";
import type { HomeCarousels, HomeSlide } from "@/lib/home/carousels";
import type { Category, Product } from "@/lib/types";
import { categoryDeletionRefusal, isDeletableCategory, isDeletableProduct, productDeletionRefusal, type DeletionContext } from "./deletion";

const category = (slug: string): Category => ({ id: `cat-${slug}`, slug, name: slug, icon: "sticker", visible: true, order: 10 } as Category);
const product = (slug: string, over: Partial<Product> = {}): Product =>
  ({ id: `p-${slug}`, slug, name: slug, description: "", status: "draft", categorySlugs: [], collectionSlugs: [], images: [], variants: [], isDemo: false, ...over }) as Product;
const slide = (href: string): HomeSlide => ({ id: "s1", title: "Slide", image: { src: "/images/products/a.webp", alt: "a", width: 1, height: 1 }, href, active: false });
const ctx = (home: Partial<HomeCarousels> = {}): DeletionContext => ({ codeIds: new Set(["cat-prints", "p-headband-1"]), home: { hero: [], selection: [], ...home } });

describe("which rubriques and fiches get an X", () => {
  it("only those created in the admin: never the code catalogue nor a demo product", () => {
    const stored = new Set(["cat-noel", "cat-prints", "p-carte-noel", "p-headband-1"]);
    const code = ctx().codeIds;
    expect(isDeletableCategory("cat-noel", stored, code)).toBe(true);
    expect(isDeletableCategory("cat-prints", stored, code)).toBe(false); // stored copy of a code rubrique: would come back
    expect(isDeletableCategory("cat-pas-encore-enregistree", stored, code)).toBe(false);
    expect(isDeletableProduct({ id: "p-carte-noel", isDemo: false }, stored, code)).toBe(true);
    expect(isDeletableProduct({ id: "p-headband-1", isDemo: false }, stored, code)).toBe(false);
    expect(isDeletableProduct({ id: "p-carte-noel", isDemo: true }, stored, code)).toBe(false);
  });
});

describe("deleting a rubrique", () => {
  it("is allowed once empty and absent from the home", () => {
    expect(categoryDeletionRefusal(category("noel"), [product("autre", { categorySlugs: ["stickers"] })], ctx())).toBeNull();
  });

  it("is refused while fiches are attached, whatever their status, with their number", () => {
    const one = [product("a", { categorySlugs: ["noel"], status: "archived" })];
    expect(categoryDeletionRefusal(category("noel"), one, ctx())).toMatch(/Retirez d'abord la fiche rattachée/);
    const three = ["a", "b", "c"].map((s) => product(s, { categorySlugs: ["noel", "stickers"] }));
    expect(categoryDeletionRefusal(category("noel"), three, ctx())).toMatch(/Retirez d'abord les 3 fiches/);
  });

  it("is refused while the home carousel links to it, even an inactive slide", () => {
    expect(categoryDeletionRefusal(category("noel"), [], ctx({ hero: [slide("/categories/noel")] }))).toMatch(/carrousel de l'accueil/);
  });

  it("is refused for a rubrique of the code catalogue", () => {
    expect(categoryDeletionRefusal(category("prints"), [], ctx())).toMatch(/catalogue de base/);
  });
});

describe("deleting a fiche", () => {
  it("is allowed for a draft or an archived fiche absent from the home", () => {
    expect(productDeletionRefusal(product("carte-noel"), ctx())).toBeNull();
    expect(productDeletionRefusal(product("carte-noel", { status: "archived" }), ctx())).toBeNull();
  });

  it("is refused while published", () => {
    expect(productDeletionRefusal(product("carte-noel", { status: "published" }), ctx())).toMatch(/repassez-la en brouillon ou archivez-la/);
  });

  it("is refused while in the home « Sélection » carousel", () => {
    expect(productDeletionRefusal(product("carte-noel"), ctx({ selection: [slide("/produits/carte-noel")] }))).toMatch(/Sélection/);
  });

  it("is refused for a demo product and for a fiche of the code catalogue", () => {
    expect(productDeletionRefusal(product("demo", { isDemo: true }), ctx())).toMatch(/démonstration/);
    expect(productDeletionRefusal(product("headband-1"), ctx())).toMatch(/catalogue de base/);
  });
});
