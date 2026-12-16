import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { minPrice, productPageState, stockToValidate } from "@/lib/catalog/visibility";
import { productVisuals } from "@/lib/catalog/visuals";
import { DemoBadge } from "@/components/ui/DemoBadge";
import { DraftBadge } from "@/components/ui/DraftBadge";
import { SlideVisual } from "@/components/ui/SlideVisual";

/** Product tile used by the shop, category and collection listings. */
export function ProductCard({ product }: { product: Product }) {
  const visual = productVisuals(product)[0];
  const price = minPrice(product);
  const prices = new Set(product.variants.filter((v) => v.active && v.priceCents !== null).map((v) => v.priceCents));
  const unavailable = productPageState(product) !== "available";
  // Pieces sold individually, one photo per model: say how many to choose from.
  const active = product.variants.filter((v) => v.active);
  // "Prix à venir" is already what formatPrice shows when there is no price.
  const unavailableLabel =
    !unavailable || price === null
      ? null
      : product.status === "draft" && product.variants.some(stockToValidate)
        ? "Stock à valider"
        : "Indisponible";
  const models = active.length > 1 && active.some((v) => v.imageSrc) ? active.length : 0;

  return (
    <Link href={`/produits/${product.slug}`} className="group block rounded-md">
      <div className="relative aspect-square overflow-hidden rounded-md border-2 border-secondary/40 shadow-[0_4px_0_rgba(43,18,32,0.12)] transition group-hover:-translate-y-0.5">
        <SlideVisual slide={visual} sizes="(max-width: 768px) 50vw, 25vw" />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="font-display text-lg leading-tight font-semibold text-ink group-hover:text-pink-strong">
          {product.name}
        </span>
        {product.isDemo && <DemoBadge />}
        {product.status === "draft" && <DraftBadge />}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">
          {price !== null && prices.size > 1 ? `Dès ${formatPrice(price)}` : formatPrice(price)}
          {models > 0 && ` · ${models} modèles`}
        </span>
        {unavailableLabel && (
          <span className="rounded-full bg-secondary/15 px-2 py-0.5 text-xs font-bold text-ink">{unavailableLabel}</span>
        )}
      </div>
    </Link>
  );
}
