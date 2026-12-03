import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminDb } from "@/lib/firebase/admin-db";
import { addPhoto, adminCatalog, deleteCategory, deleteProduct, saveCategory, saveProduct } from "@/lib/catalog/admin-repository";
import { readDraftPhoto } from "@/lib/catalog/admin-storage";
import { CATEGORIES_COLLECTION, PRODUCTS_COLLECTION } from "@/lib/catalog/stored-catalog";
import { codeCarousels } from "@/lib/home/carousels";
import { saveHomeCarousels } from "@/lib/home/repository";

// Fictitious data only, on the Firestore and Storage emulators. The catalogue admin opens on the emulators in `next dev` (admin-gate.ts).
const host = () => process.env.FIRESTORE_EMULATOR_HOST;
beforeEach(async () => {
  vi.stubEnv("NODE_ENV", "development");
  await fetch(`http://${host()}/emulator/v1/projects/demo-dourya/databases/(default)/documents`, { method: "DELETE" });
});
afterEach(() => vi.unstubAllEnvs());

const newCategory = () => saveCategory({ id: null, slug: "noel-test", name: "Noël test", description: "", icon: "sticker", visible: true, order: 50 });
const newProduct = async (categorySlugs: string[] = []) =>
  (
    await saveProduct({
      id: null,
      slug: "carte-noel-test",
      name: "Carte Noël test",
      description: "Une carte de test.",
      status: null,
      categorySlugs,
      variants: [{ id: "unite", name: "À l'unité", priceCents: 300, stockMode: "stocked", stock: 2, active: true, imageSrc: null }],
    })
  ).product;
const exists = async (collection: string, id: string) => (await adminDb().collection(collection).doc(id).get()).exists;
// Smallest bytes the Storage emulator accepts as a draft photo (content is not decoded here).
const WEBP = new Uint8Array(Buffer.from("RIFF0000WEBPVP8 "));

describe("deleting a rubrique created in the admin", () => {
  it("deletes an empty rubrique", async () => {
    const category = await newCategory();
    await deleteCategory(category.id);
    expect(await exists(CATEGORIES_COLLECTION, category.id)).toBe(false);
  });

  it("is refused while a fiche is attached, then allowed once the fiche is detached", async () => {
    const category = await newCategory();
    const product = await newProduct([category.slug]);
    await expect(deleteCategory(category.id)).rejects.toThrow("Retirez d'abord la fiche rattachée");
    await adminDb().collection(PRODUCTS_COLLECTION).doc(product.id).update({ categorySlugs: [] });
    await deleteCategory(category.id);
    expect(await exists(CATEGORIES_COLLECTION, category.id)).toBe(false);
  });

  it("is refused while the home carousel links to it", async () => {
    const category = await newCategory();
    const home = codeCarousels();
    home.hero = [{ ...home.hero[0], id: "hero-noel", href: `/categories/${category.slug}` }];
    await saveHomeCarousels(home, "admin_a");
    await expect(deleteCategory(category.id)).rejects.toThrow("carrousel de l'accueil");
    expect(await exists(CATEGORIES_COLLECTION, category.id)).toBe(true);
  });

  it("never deletes a rubrique of the code catalogue, even a stored copy", async () => {
    await adminDb().collection(CATEGORIES_COLLECTION).doc("cat-prints").set({ id: "cat-prints", slug: "prints", name: "Prints", icon: "print", visible: true, order: 1 });
    await expect(deleteCategory("cat-prints")).rejects.toThrow();
    await expect(deleteCategory("cat-inconnue")).rejects.toThrow("Rubrique introuvable.");
  });
});

describe("deleting a fiche created in the admin", () => {
  it("deletes a draft fiche and its draft photos", async () => {
    const product = await newProduct();
    await addPhoto(product.id, "webp", WEBP, { width: 800, height: 800 }, "Carte");
    const stored = (await adminCatalog()).products.find((p) => p.id === product.id)!;
    const file = stored.images[0].storagePath!.split("/").pop()!;
    expect(await readDraftPhoto(product.id, file)).not.toBeNull();

    await deleteProduct(product.id);
    expect(await exists(PRODUCTS_COLLECTION, product.id)).toBe(false);
    expect(await readDraftPhoto(product.id, file)).toBeNull();
  });

  it("is refused while published, allowed once archived", async () => {
    const product = await newProduct();
    await adminDb().collection(PRODUCTS_COLLECTION).doc(product.id).update({ status: "published" });
    await expect(deleteProduct(product.id)).rejects.toThrow("repassez-la en brouillon ou archivez-la");
    await adminDb().collection(PRODUCTS_COLLECTION).doc(product.id).update({ status: "archived" });
    await deleteProduct(product.id);
    expect(await exists(PRODUCTS_COLLECTION, product.id)).toBe(false);
  });

  it("is refused while in the home « Sélection » carousel", async () => {
    const product = await newProduct();
    const home = codeCarousels();
    home.selection = [{ ...home.selection[0], id: "sel-carte", href: `/produits/${product.slug}` }];
    await saveHomeCarousels(home, "admin_a");
    await expect(deleteProduct(product.id)).rejects.toThrow("Sélection");
    expect(await exists(PRODUCTS_COLLECTION, product.id)).toBe(true);
  });

  it("never deletes a fiche of the code catalogue nor a demo product", async () => {
    const { products } = await adminCatalog();
    const code = products.find((p) => !p.isDemo)!;
    const demo = products.find((p) => p.isDemo);
    await expect(deleteProduct(code.id)).rejects.toThrow();
    if (demo) await expect(deleteProduct(demo.id)).rejects.toThrow("démonstration");
  });
});
