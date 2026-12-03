import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, formatDate } from "@/components/account/ui";
import { ShippingSettingsForm } from "@/components/admin/ShippingSettingsForm";
import { AdminHeader } from "@/components/admin/catalog/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { catalogAdminEnabled } from "@/lib/catalog/admin-gate";
import { formatPrice } from "@/lib/format";
import { getShippingSettings, shippingSettingsUpdatedAt } from "@/lib/orders/repository";

export const metadata: Metadata = { title: "Expédition" };

async function ShippingContent() {
  await requireAdmin();
  const [settings, updatedAt] = await Promise.all([getShippingSettings(), shippingSettingsUpdatedAt()]);
  const open = catalogAdminEnabled(process.env);
  return (
    <>
      <AdminHeader title="Expédition" back={{ href: "/admin", label: "Administration" }} />
      <div className="mt-8 space-y-6">
        <Card title="Comment ça marche">
          <p className="text-ink-muted">
            Chaque commande paie les mêmes frais de port, quel que soit son contenu : {formatPrice(settings.flatRateCents)} aujourd&apos;hui. Le montant est affiché au client
            avant qu&apos;il valide sa commande et recalculé par le serveur au paiement. La livraison est proposée en France métropolitaine, Corse comprise. Il n&apos;y a pas
            de livraison offerte.
          </p>
          <p className="mt-2 text-sm text-ink-muted">Dernier enregistrement : {updatedAt ? formatDate(updatedAt) : "jamais (montant par défaut)"}.</p>
        </Card>
        {open ? (
          <ShippingSettingsForm settings={settings} />
        ) : (
          <Card title="Lecture seule">
            <p className="text-ink-muted">L&apos;administration n&apos;est pas ouverte ici : les réglages se modifient sur dourya.fr.</p>
          </Card>
        )}
      </div>
    </>
  );
}

export default function ShippingAdminPage() {
  return (
    <Suspense fallback={<p role="status" className="text-ink-muted">Chargement…</p>}>
      <ShippingContent />
    </Suspense>
  );
}
