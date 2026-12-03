import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@/components/account/ui";
import { CategoryForm } from "@/components/admin/catalog/CategoryForm";
import { DeleteButton } from "@/components/admin/catalog/DeleteButton";
import { AdminHeader, CatalogClosed, ICON_LABEL } from "@/components/admin/catalog/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { catalogAdminState } from "@/lib/catalog/admin-gate";
import { adminCatalog, deletionContext } from "@/lib/catalog/admin-repository";
import { categoryDeletionRefusal, isDeletableCategory } from "@/lib/catalog/deletion";

export const metadata: Metadata = { title: "Rubriques" };

async function Content() {
  await requireAdmin();
  const state = catalogAdminState(process.env);
  if (!state.enabled) return <CatalogClosed state={state} />;
  const [{ categories, products, storedCategoryIds }, context] = await Promise.all([adminCatalog(), deletionContext()]);
  return (
    <div className="mt-8 space-y-6">
      <Card title="Nouvelle rubrique">
        <CategoryForm />
      </Card>
      <Card title={`Rubriques (${categories.length})`}>
        <ul className="space-y-3">
          {categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start gap-2">
              <details className="min-w-0 flex-1 rounded-2xl bg-surface-muted px-4 py-3">
                <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 text-ink">
                  <span className="font-semibold">
                    {c.name} <span className="text-sm font-normal text-ink-muted">· {ICON_LABEL[c.icon]} · {products.filter((p) => p.categorySlugs.includes(c.slug)).length} fiche(s)</span>
                  </span>
                  <span className="text-sm text-ink-muted">{c.visible ? "Visible" : "Masquée"}</span>
                </summary>
                <div className="mt-4">
                  <CategoryForm category={c} />
                </div>
              </details>
              {/* Only the rubriques created here: those of the code would come back at once (deletion.ts). */}
              {isDeletableCategory(c.id, storedCategoryIds, context.codeIds) && (
                <DeleteButton kind="category" id={c.id} name={c.name} blocked={categoryDeletionRefusal(c, products, context)} />
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <>
      <AdminHeader title="Rubriques" back={{ href: "/admin/catalogue", label: "Catalogue" }} />
      <Suspense fallback={<p role="status" className="mt-8 text-ink-muted">Chargement…</p>}>
        <Content />
      </Suspense>
    </>
  );
}
