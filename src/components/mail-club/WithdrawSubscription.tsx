"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { withdrawMailClubAction, type CancelState } from "@/app/mon-compte/abonnement/actions";
import { Notice } from "@/components/auth/FormParts";
import { secondaryButton } from "@/components/account/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";

/** Mail Club withdrawal (CGV article 7): stops the subscription at once. Site modal, never window.confirm. */
export function WithdrawSubscription() {
  const [ask, confirmDialog] = useConfirm();
  const [state, setState] = useState<CancelState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <section aria-labelledby="mail-club-withdraw" className="space-y-3 rounded-lg p-4 ring-1 ring-secondary/40">
      <h3 id="mail-club-withdraw" className="font-display text-xl font-semibold text-ink">
        Rétractation (14 jours)
      </h3>
      <p className="text-sm text-ink-muted">
        Dans les 14 jours suivant la réception de votre premier pack. L&apos;abonnement est arrêté tout de suite et vous êtes remboursé ; un pack déjà
        reçu est à nous renvoyer.
      </p>
      <button
        type="button"
        disabled={pending}
        className={secondaryButton}
        onClick={async () => {
          const ok = await ask({
            title: "Se rétracter du Mail Club ?",
            message:
              "Votre abonnement sera arrêté immédiatement : plus aucun prélèvement ni envoi. Vous serez remboursé de ce que vous avez payé et un pack déjà reçu est à nous renvoyer. Vous recevrez un accusé de réception par e-mail. Pour seulement arrêter les prochains prélèvements, choisissez plutôt « Résilier l'abonnement ».",
            confirmLabel: "Confirmer la rétractation",
            cancelLabel: "Garder mon abonnement",
            tone: "danger",
          });
          if (!ok) return;
          startTransition(async () => {
            setState(await withdrawMailClubAction());
            router.refresh();
          });
        }}
      >
        {pending ? "Envoi…" : "Se rétracter du contrat ici"}
      </button>
      {state.status !== "idle" && state.message && <Notice tone={state.status === "ok" ? "success" : "error"}>{state.message}</Notice>}
      {confirmDialog}
    </section>
  );
}
