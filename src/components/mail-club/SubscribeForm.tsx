"use client";

import Link from "next/link";
import { useActionState } from "react";
import { subscribeMailClubAction, type AddressValues, type SubscribeState } from "@/app/infos/mail-club/actions";
import { Field, Notice, Select, SubmitButton } from "@/components/auth/FormParts";
import { accountConfig } from "@/config/commerce";

const initial: SubscribeState = { status: "idle" };

/**
 * Delivery address + terms checkbox + button. The address is asked here, not
 * on Stripe's page: the server validates it (metropolitan France, Corsica
 * included) and keeps it for every pack. The server checks everything again
 * (session, address, terms, existing subscription).
 */
export function SubscribeForm({ priceLabel, defaultAddress }: { priceLabel: string; defaultAddress?: AddressValues }) {
  const [state, action, pending] = useActionState(subscribeMailClubAction, initial);
  const values = state.values ?? defaultAddress ?? {};
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <fieldset className="space-y-4">
        <legend className="font-bold text-ink">Adresse de livraison des packs</legend>
        <p className="text-sm text-ink-muted">France métropolitaine, Corse comprise.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="fullName" label="Nom du destinataire" autoComplete="name" required defaultValue={values.fullName} error={errors.fullName} />
          </div>
          <div className="sm:col-span-2">
            <Field id="line1" label="Adresse" autoComplete="address-line1" required defaultValue={values.line1} error={errors.line1} />
          </div>
          <div className="sm:col-span-2">
            <Field id="line2" label="Complément (facultatif)" autoComplete="address-line2" defaultValue={values.line2} error={errors.line2} />
          </div>
          <Field id="postalCode" label="Code postal" autoComplete="postal-code" inputMode="numeric" required defaultValue={values.postalCode} error={errors.postalCode} />
          <Field id="city" label="Ville" autoComplete="address-level2" required defaultValue={values.city} error={errors.city} />
          <div className="sm:col-span-2">
            <label htmlFor="country" className="block text-sm font-bold text-ink">
              Pays
            </label>
            <Select id="country" name="country" defaultValue={values.country ?? "FR"} autoComplete="country">
              {accountConfig.addressCountries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
            {errors.country && <p className="mt-1 text-sm font-bold text-pink-strong">{errors.country}</p>}
          </div>
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          name="acceptTerms"
          required
          aria-invalid={state.termsError ? true : undefined}
          aria-describedby="mail-club-terms-note"
          className="mt-0.5 size-5 shrink-0 accent-pink-strong"
        />
        <span>
          J&apos;accepte les{" "}
          <Link href="/infos/cgv" className="font-bold underline">
            conditions générales de vente
          </Link>{" "}
          et un abonnement mensuel de {priceLabel}, reconduit chaque mois à la date anniversaire jusqu&apos;à résiliation.
        </span>
      </label>
      <p id="mail-club-terms-note" className="text-sm text-ink-muted">
        Résiliable à tout moment depuis votre compte : aucun nouveau prélèvement après la résiliation, le mois déjà payé est envoyé.
      </p>
      {state.status === "error" && state.message && <Notice tone="error">{state.message}</Notice>}
      <SubmitButton pending={pending} pendingLabel="Redirection vers le paiement…">
        M&apos;abonner pour {priceLabel}
      </SubmitButton>
    </form>
  );
}
