import { isValidFlatRate } from "@/config/shipping";
import { formatPrice } from "@/lib/format";
import type { PaymentMethodsReading, StripeErrorCategory, StripeKeyIssue, StripeMode } from "@/lib/payments/stripe-client";
import type { ShippingSettings } from "@/lib/shipping/types";
import type { Product } from "@/lib/types";

/**
 * "Prêt à ouvrir" checklist: what must be true before real sales open on
 * dourya.fr. Pure function (no env, no Firestore), so it is unit tested. The
 * input carries states and names only: never a key, a secret or a customer.
 */

export type ReadinessInput = {
  vercelEnv: string | undefined;
  /** Mode of STRIPE_SECRET_KEY as written (before the production-only rule). */
  keyMode: StripeMode | null;
  /** Why the key was refused (category only, never a value). */
  keyIssue?: StripeKeyIssue | null;
  webhookSecretSet: boolean;
  /** Payment method configuration read from Stripe (GET only), for the key of this deployment. */
  paymentMethods: PaymentMethodsReading;
  email: { mode: "firebase" | "test" | "resend"; missing: string[] };
  allowLive: boolean;
  checkoutEnabled: boolean;
  mailClubLiveEnabled: boolean;
  taxConfirmed: boolean;
  shipping: ShippingSettings;
  /** Products currently listed for sale (published, visible category). */
  listed: Product[];
  /** undefined = "(default)". */
  databaseId: string | undefined;
  siteOrigin: string;
  productionOrigin: string;
  /** legalIdentity.siren is a valid 9-digit number (shown on the legal pages). */
  sirenSet: boolean;
};

export type ReadinessCheck = {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
  /** false: does not block the shop opening (e.g. the Mail Club). */
  required: boolean;
};

const KEY_ISSUE: Record<StripeKeyIssue, string> = {
  missing: "variable vide ou absente sur ce déploiement.",
  publishable: "clé publiable (pk_) au lieu de la clé secrète (sk_).",
  webhook_secret: "secret de webhook (whsec_) au lieu de la clé secrète (sk_).",
  quoted: "la valeur est entourée de guillemets.",
  inner_whitespace: "espace ou retour à la ligne dans la valeur.",
  unknown_prefix: "ne commence pas par sk_live_ ou rk_live_.",
  too_short: "valeur trop courte (clé tronquée ?).",
  unexpected_chars: "le préfixe est bon mais la suite contient des caractères inattendus.",
};

const READ_ERROR: Partial<Record<StripeErrorCategory, string>> = {
  unauthorized: "lecture refusée (clé restreinte sans droit de lecture sur les configurations de moyens de paiement ?).",
  rate_limited: "Stripe limite les appels, recharger la page plus tard.",
  network: "Stripe injoignable, recharger la page.",
  unavailable: "Stripe indisponible, recharger la page.",
  bad_response: "aucune configuration par défaut trouvée.",
};

/** Card on, Link off in the default configuration of the account behind the key. */
function paymentMethodsCheck(reading: PaymentMethodsReading): ReadinessCheck {
  const base = { id: "payment_methods", label: "Moyens de paiement Stripe : carte seule, Link désactivé", required: true };
  if (reading.status === "no_key") return { ...base, ok: false, detail: "Non vérifiable : aucune clé Stripe valide sur ce déploiement." };
  if (reading.status === "unreadable") return { ...base, ok: false, detail: `Non vérifiable : ${READ_ERROR[reading.category] ?? `erreur Stripe (${reading.category}).`}` };
  const { card, link, others } = reading.settings;
  const account = reading.mode === "live" ? "Compte live" : "Compte test";
  const parts = [
    card ? "carte activée" : "carte désactivée",
    link ? "Link activé (à désactiver dans Stripe : Paramètres > Moyens de paiement)" : "Link désactivé",
    ...(others.length > 0 ? [`autres moyens actifs, non proposés par le site : ${others.join(", ")}`] : []),
  ];
  return { ...base, ok: card && !link, detail: `${account} : ${parts.join(" ; ")}.` };
}

const sellable = (p: Product) =>
  !p.isDemo && p.variants.some((v) => v.active && v.priceCents !== null && (v.stockMode === "made_to_order" || (v.stock ?? 0) > 0));

export function readinessChecks(input: ReadinessInput): ReadinessCheck[] {
  const enabledZones = input.shipping.zones.filter((z) => z.enabled);
  const flatRateOk = isValidFlatRate(input.shipping.flatRateCents);
  const real = input.listed.filter(sellable);
  const demo = input.listed.filter((p) => p.isDemo);
  const emailOk = input.email.mode === "resend" && input.email.missing.length === 0;

  return [
    {
      id: "deployment",
      label: "Déploiement de production",
      ok: input.vercelEnv === "production",
      detail: `VERCEL_ENV : ${input.vercelEnv ?? "absent (local)"}`,
      required: true,
    },
    {
      id: "stripe_key",
      label: "Clé Stripe live",
      ok: input.keyMode === "live",
      detail:
        input.keyMode === "live"
          ? "Clé live configurée."
          : input.keyMode === "test"
            ? "Clé de test : paiements fictifs uniquement."
            : input.keyIssue
              ? `Aucune clé valide : ${KEY_ISSUE[input.keyIssue]}`
              : "Aucune clé valide.",
      required: true,
    },
    {
      id: "webhook",
      label: "Secret du webhook Stripe",
      ok: input.webhookSecretSet,
      detail: input.webhookSecretSet ? "Configuré (à créer à nouveau pour le compte live)." : "Absent ou invalide.",
      required: true,
    },
    paymentMethodsCheck(input.paymentMethods),
    {
      id: "email",
      label: "E-mails transactionnels (Resend)",
      ok: emailOk,
      detail:
        input.email.mode !== "resend"
          ? `Transport : ${input.email.mode} (attendu : resend).`
          : input.email.missing.length > 0
            ? `Variables manquantes : ${input.email.missing.join(", ")}.`
            : "Resend configuré.",
      required: true,
    },
    {
      id: "tax",
      label: "Statut TVA confirmé",
      ok: input.taxConfirmed,
      detail: input.taxConfirmed ? "Mention de prix définie." : "taxConfig.status à confirmer.",
      required: true,
    },
    {
      id: "shipping",
      label: "Frais de port et zone de livraison",
      ok: flatRateOk && enabledZones.length > 0,
      detail: [
        flatRateOk ? `Forfait : ${formatPrice(input.shipping.flatRateCents)} par commande.` : "Forfait invalide.",
        enabledZones.length > 0 ? `Livraison : ${enabledZones.map((z) => z.code).join(", ")}.` : "Aucune zone de livraison ouverte.",
      ].join(" "),
      required: true,
    },
    {
      id: "products",
      label: "Produits réels en vente",
      ok: real.length > 0,
      detail: `${real.length} produit(s) publié(s) avec un prix et du stock (ou fabriqué(s) à la commande).`,
      required: true,
    },
    {
      id: "demo",
      label: "Aucun produit de démo en vente",
      ok: demo.length === 0,
      detail: demo.length === 0 ? "Aucun." : `${demo.length} produit(s) de démo encore publié(s).`,
      required: true,
    },
    {
      id: "database",
      label: "Base Firestore de production",
      ok: input.databaseId === undefined,
      detail: `Base : ${input.databaseId ?? "(default)"}`,
      required: true,
    },
    {
      id: "site",
      label: "Adresse du site",
      ok: input.siteOrigin === input.productionOrigin,
      detail: input.siteOrigin,
      required: true,
    },
    {
      id: "siren",
      label: "SIREN dans les mentions légales",
      ok: input.sirenSet,
      detail: input.sirenSet
        ? "Affiché sur les mentions légales et la politique de confidentialité."
        : "legalIdentity.siren vide (src/config/legal.ts) : les pages affichent « en cours d’attribution ».",
      required: true,
    },
    {
      id: "allow_live",
      label: "Paiement live autorisé dans le code",
      ok: input.allowLive,
      detail: "paymentConfig.allowLive (dernier interrupteur, après accord).",
      required: true,
    },
    {
      id: "checkout",
      label: "Vente ouverte dans le code",
      ok: input.checkoutEnabled,
      detail: "commerceConfig.checkoutEnabled (dernier interrupteur, après accord).",
      required: true,
    },
    {
      id: "mail_club",
      label: "Mail Club en live",
      ok: input.mailClubLiveEnabled,
      detail: "mailClubConfig.liveEnabled : facultatif pour ouvrir la boutique.",
      required: false,
    },
  ];
}

/** Ready when every required check passes. */
export function isReady(checks: ReadinessCheck[]): boolean {
  return checks.every((c) => c.ok || !c.required);
}
