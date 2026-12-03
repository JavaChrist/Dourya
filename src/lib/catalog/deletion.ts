import type { HomeCarousels } from "@/lib/home/carousels";
import type { Category, Product } from "@/lib/types";

/**
 * Deletion rules of the catalogue admin. Pure, so they can be unit-tested.
 *
 * Only what the admin created can be deleted: a rubrique or a fiche of the
 * code (src/data, fixtures) would come back at once, since the shop merges the
 * code catalogue with the stored one (merge.ts). Orders keep their own copy of
 * name and price (OrderLineSnapshot) and carts show « plus disponible »
 * (cart/pricing.ts): a deleted fiche never changes an order.
 */
export type DeletionContext = {
  /** Ids of the code catalogue (src/data): never deletable. */
  codeIds: ReadonlySet<string>;
  /** Carousels the home shows: the stored ones, else those of src/data/home.ts. */
  home: HomeCarousels;
};

const usedOnHome = (slides: HomeCarousels["hero"], href: string) => slides.some((s) => s.href === href);

/** The X is offered on a rubrique: created in the admin (stored, not in the code). */
export const isDeletableCategory = (id: string, storedIds: ReadonlySet<string>, codeIds: ReadonlySet<string>) => storedIds.has(id) && !codeIds.has(id);

/** The X is offered on a fiche: created in the admin, not a demo product. */
export const isDeletableProduct = (p: Pick<Product, "id" | "isDemo">, storedIds: ReadonlySet<string>, codeIds: ReadonlySet<string>) =>
  !p.isDemo && storedIds.has(p.id) && !codeIds.has(p.id);

/** Why this rubrique cannot be deleted now, or null. `products` are all the fiches, every status. */
export function categoryDeletionRefusal(category: Category, products: readonly Product[], ctx: DeletionContext): string | null {
  if (ctx.codeIds.has(category.id)) return "Cette rubrique fait partie du catalogue de base : masquez-la plutôt.";
  const count = products.filter((p) => p.categorySlugs.includes(category.slug)).length;
  if (count === 1) return "Retirez d'abord la fiche rattachée à cette rubrique (onglet « Informations » de la fiche), puis supprimez-la.";
  if (count > 1) return `Retirez d'abord les ${count} fiches rattachées à cette rubrique (onglet « Informations » de chaque fiche), puis supprimez-la.`;
  if (usedOnHome(ctx.home.hero, `/categories/${category.slug}`))
    return "Cette rubrique est utilisée dans le carrousel de l'accueil : retirez-la d'abord dans Admin → Accueil.";
  return null;
}

/** Why this fiche cannot be deleted now, or null. */
export function productDeletionRefusal(product: Product, ctx: DeletionContext): string | null {
  if (product.isDemo) return "Les produits de démonstration ne se modifient pas ici.";
  if (ctx.codeIds.has(product.id)) return "Cette fiche fait partie du catalogue de base : archivez-la plutôt.";
  if (product.status === "published") return "Cette fiche est publiée : repassez-la en brouillon ou archivez-la, puis supprimez-la.";
  if (usedOnHome(ctx.home.selection, `/produits/${product.slug}`))
    return "Cette fiche est utilisée dans le carrousel « Sélection » de l'accueil : retirez-la d'abord dans Admin → Accueil.";
  return null;
}
