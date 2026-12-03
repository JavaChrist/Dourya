import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { primaryButton } from "@/components/account/ui";
import { DeleteButton } from "@/components/admin/catalog/DeleteButton";
import { Notice } from "@/components/auth/FormParts";
import { AdminHeader, CatalogClosed, DraftOnlyNotice, STATUS_LABEL } from "@/components/admin/catalog/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { catalogAdminState } from "@/lib/catalog/admin-gate";
import { adminCatalog, deletionContext } from "@/lib/catalog/admin-repository";
import { isDeletableProduct, productDeletionRefusal } from "@/lib/catalog/deletion";
import { isDraftPhotoUrl } from "@/lib/catalog/draft-photo-url";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Fiches produits" };

async function Content({ searchParams }: { searchParams: Promise<{ supprimee?: string }> }) {
  await requireAdmin();
  const state = catalogAdminState(process.env);
  if (!state.enabled) return <CatalogClosed state={state} />;
  const [{ products, storedProductIds }, context] = await Promise.all([adminCatalog(), deletionContext()]);
  const deleted = (await searchParams).supprimee === "1";
  const real = products.filter((p) => !p.isDemo);
  return (
    <div className="mt-8 space-y-6">
      {deleted && <Notice tone="success">Fiche supprimée.</Notice>}
      <DraftOnlyNotice mode={state.mode} />
      <ul className="divide-y divide-secondary/30 rounded-lg bg-white ring-1 ring-secondary/30">
        {real.map((p) => {
          const cover = p.images[0];
          const prices = p.variants.map((v) => v.priceCents).filter((c): c is number => c !== null);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-2 pr-3 hover:bg-surface-muted">
              <Link href={`/admin/catalogue/produits/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border-2 border-secondary/40 bg-white">
                  {cover && <Image src={cover.src} alt="" fill sizes="56px" className="bg-white object-contain" unoptimized={isDraftPhotoUrl(cover.src)} />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{p.name}</p>
                  <p className="text-sm text-ink-muted">
                    {STATUS_LABEL[p.status]} · {prices.length ? formatPrice(Math.min(...prices)) : "prix à fixer"} · {p.images.length} photo(s)
                    {storedProductIds.has(p.id) ? "" : " · pas encore importée"}
                  </p>
                </div>
              </Link>
              {isDeletableProduct(p, storedProductIds, context.codeIds) && (
                <DeleteButton kind="product" id={p.id} name={p.name} blocked={productDeletionRefusal(p, context)} />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function ProductsPage(props: { searchParams: Promise<{ supprimee?: string }> }) {
  return (
    <>
      <AdminHeader title="Fiches produits" back={{ href: "/admin/catalogue", label: "Catalogue" }}>
        <Link href="/admin/catalogue/produits/nouveau" className={primaryButton}>
          <Plus aria-hidden className="size-5" />
          Nouvelle fiche
        </Link>
      </AdminHeader>
      <Suspense fallback={<p role="status" className="mt-8 text-ink-muted">Chargement…</p>}>
        <Content {...props} />
      </Suspense>
    </>
  );
}
