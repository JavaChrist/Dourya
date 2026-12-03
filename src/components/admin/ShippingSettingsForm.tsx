"use client";

import { useActionState, useRef, useState, type FormEvent } from "react";
import { saveShippingAction } from "@/app/admin/expedition/actions";
import type { FormState } from "@/app/mon-compte/actions";
import { Card, FormMessage, primaryButton } from "@/components/account/ui";
import { inputClass } from "@/components/auth/FormParts";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { formatPrice } from "@/lib/format";
import { centsToEuros, eurosToCents } from "@/lib/shipping/form";
import type { ShippingSettings } from "@/lib/shipping/types";

const idle: FormState = { status: "idle" };

/** One field: the flat shipping price of an order. Controlled, so a refused save keeps what was typed. */
export function ShippingSettingsForm({ settings }: { settings: ShippingSettings }) {
  const [state, action, pending] = useActionState(saveShippingAction, idle);
  const [ask, dialog] = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const [flatRate, setFlatRate] = useState(centsToEuros(settings.flatRateCents));
  const error = state.status === "error" ? state.errors?.flatRate : undefined;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    event.preventDefault();
    const cents = eurosToCents(flatRate);
    const ok = await ask({
      title: "Enregistrer les frais de port ?",
      message: `Frais de port : ${cents !== null ? formatPrice(cents) : flatRate} par commande, à la place de ${formatPrice(settings.flatRateCents)}. Le nouveau montant s'applique aux commandes passées ensuite ; les commandes déjà passées gardent le leur.`,
      confirmLabel: "Enregistrer",
    });
    if (ok) {
      confirmed.current = true;
      form.current?.requestSubmit();
    }
  };

  return (
    <form ref={form} action={action} onSubmit={(e) => void onSubmit(e)} className="space-y-6">
      <FormMessage state={state} />
      <Card title="Frais de port">
        <label className="block max-w-xs text-sm font-semibold text-ink">
          Montant par commande <span className="font-normal text-ink-muted">(€, par exemple 3,50)</span>
          <input
            name="flatRate"
            value={flatRate}
            onChange={(ev) => setFlatRate(ev.target.value)}
            inputMode="decimal"
            maxLength={9}
            autoComplete="off"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "flatRate-error" : undefined}
            className={`${inputClass} px-3 text-sm`}
          />
          {error && (
            <span id="flatRate-error" className="mt-1 block text-xs font-normal text-pink-strong">
              {error}
            </span>
          )}
        </label>
        <p className="mt-2 text-sm text-ink-muted">Le même montant pour toute commande livrée en France métropolitaine (Corse comprise), quel que soit son contenu.</p>
      </Card>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
      {dialog}
    </form>
  );
}
