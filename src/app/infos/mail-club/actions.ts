"use server";

import { redirect } from "next/navigation";
import { siteOrigin } from "@/config/site";
import { validateAddress, type FieldErrors } from "@/lib/account/validation";
import { getSessionUser } from "@/lib/auth/dal";
import { getStripe, stripeMode } from "@/lib/payments/stripe";
import { isStripeCheckoutUrl } from "@/lib/payments/stripe-client";
import { allowAction } from "@/lib/security/limit";
import { startMailClub } from "@/lib/subscriptions/service";
import { mailClubSwitch } from "@/lib/subscriptions/switch";

// Not exported: a "use server" file only exports async functions (and types).
const ADDRESS_FIELDS = ["fullName", "line1", "line2", "postalCode", "city", "country"] as const;
export type AddressValues = Partial<Record<(typeof ADDRESS_FIELDS)[number], string>>;

export type SubscribeState = {
  status: "idle" | "error";
  message?: string;
  termsError?: boolean;
  fieldErrors?: FieldErrors;
  /** What was typed, shown again after an error (the form is reset by React after each submit). */
  values?: AddressValues;
};

const MESSAGES = {
  closed: "L'abonnement en ligne ouvrira prochainement.",
  already: "Vous êtes déjà abonné au Mail Club. Retrouvez votre abonnement dans votre compte.",
  terms: "Cochez la case pour accepter les conditions de l'abonnement.",
  unverified: "Confirmez d'abord votre adresse e-mail (lien reçu à l'inscription), puis réessayez.",
  error: "L'abonnement n'a pas pu être préparé. Réessayez dans un instant.",
  rate_limited: "Trop de tentatives. Réessayez dans quelques minutes.",
  address: "Vérifiez l'adresse de livraison : le Mail Club est livré en France métropolitaine (Corse comprise).",
} as const;

/**
 * Starts the subscription on Stripe's hosted page. Signed-in, verified customers only.
 * The delivery address is validated here (metropolitan France) before Stripe: its page asks none.
 */
export async function subscribeMailClubAction(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  const user = await getSessionUser();
  if (!user) redirect("/connexion?next=/infos/mail-club");
  if (!(await allowAction("mailclub:subscribe", user.uid))) return { status: "error", message: MESSAGES.rate_limited };
  if (!user.emailVerified) return { status: "error", message: MESSAGES.unverified };

  const values: AddressValues = {};
  for (const name of ADDRESS_FIELDS) {
    const v = formData.get(name);
    if (typeof v === "string") values[name] = v.slice(0, 200);
  }
  const address = validateAddress(values);
  if (!address.ok) return { status: "error", message: MESSAGES.address, fieldErrors: address.errors, values };
  const { fullName, line1, line2, postalCode, city, country } = address.value;

  const result = await startMailClub({
    user: { uid: user.uid, email: user.email },
    acceptTerms: formData.get("acceptTerms") === "on",
    shipping: { name: fullName, line1, ...(line2 ? { line2 } : {}), postalCode, city, country },
    stripe: getStripe(),
    // Checked here, on the server, before any Stripe session: the page alone is not trusted.
    sw: mailClubSwitch(process.env, stripeMode(), user.uid),
    origin: siteOrigin(),
    now: new Date(),
  });
  if (result.kind === "redirect") {
    // Only Stripe's hosted page.
    if (!isStripeCheckoutUrl(result.url)) return { status: "error", message: MESSAGES.error };
    redirect(result.url);
  }
  if (result.kind === "terms") return { status: "error", message: MESSAGES.terms, termsError: true, values };
  return { status: "error", message: MESSAGES[result.kind], values };
}
