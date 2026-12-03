"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelMailClubAction, type CancelState } from "@/app/mon-compte/abonnement/actions";
import { Notice } from "@/components/auth/FormParts";
import { secondaryButton } from "@/components/account/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";

/** "Résilier": stops the next payments, the paid month is kept (CGV 5.4). Site modal, never window.confirm. */
export function CancelSubscription({ endLabel }: { endLabel: string }) {
  const [ask, confirmDialog] = useConfirm();
  const [state, setState] = useState<CancelState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <section aria-labelledby="mail-club-cancel" className="space-y-3 rounded-lg p-4 ring-1 ring-secondary/40">
      <h3 id="mail-club-cancel" className="font-display text-xl font-semibold text-ink">
        Résilier l&apos;abonnement
      </h3>
      <p className="text-sm text-ink-muted">
        Plus aucun prélèvement après le mois en cours. Le pack déjà payé vous est envoyé. Pas de remboursement.
      </p>
      <button
        type="button"
        disabled={pending}
        className={secondaryButton}
        onClick={async () => {
          const ok = await ask({
            title: "Résilier le Mail Club ?",
            message: `Plus aucun prélèvement ne sera effectué. Votre abonnement reste actif jusqu'au ${endLabel} et le pack déjà payé vous sera envoyé. Le mois payé n'est pas remboursé.`,
            confirmLabel: "Résilier sans remboursement",
            cancelLabel: "Garder mon abonnement",
            tone: "danger",
          });
          if (!ok) return;
          startTransition(async () => {
            setState(await cancelMailClubAction());
            router.refresh();
          });
        }}
      >
        {pending ? "Résiliation…" : "Résilier mon abonnement"}
      </button>
      {state.status !== "idle" && state.message && <Notice tone={state.status === "ok" ? "success" : "error"}>{state.message}</Notice>}
      {confirmDialog}
    </section>
  );
}
