import type { PromoMessage } from "@/lib/types";

const MESSAGE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Promo banner and Mail Club block of the home, composed in Admin → Accueil
 * and stored on the same Firestore document as the carousels (`settings/home`).
 * Pure: parsing and validation, so it can be unit-tested. When a field is
 * missing, the home keeps src/data/home.ts.
 *
 * Order of banner messages = array order. An inactive message is kept in the
 * admin, never shown. Links are site paths (`/…`), never an external URL.
 */

export type HomeBannerMessage = {
  id: string;
  text: string;
  /** Site path, e.g. `/categories/stickers`. Empty: the message is not a link. */
  href: string;
  active: boolean;
};

export type HomeMailClub = {
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
};

export type HomeBannerInput = HomeBannerMessage;
export type HomeMailClubInput = HomeMailClub;

export const HOME_CONTENT_LIMITS = {
  messages: 12,
  text: 80,
  href: 200,
  eyebrow: 40,
  title: 80,
  description: 400,
  ctaLabel: 40,
} as const;

/** Site path only: starts with `/`, not `//`, no whitespace or backslash. */
export function isInternalHref(href: string): boolean {
  return href.length > 0 && href.length <= HOME_CONTENT_LIMITS.href && href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") && !/\s/.test(href);
}

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function parseMessage(raw: unknown): HomeBannerMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && MESSAGE_ID_PATTERN.test(r.id) ? r.id : undefined;
  const message = typeof r.text === "string" && r.text.trim() && r.text.trim().length <= HOME_CONTENT_LIMITS.text ? r.text.trim() : undefined;
  if (!id || !message || typeof r.active !== "boolean") return null;
  const href = typeof r.href === "string" ? r.href.trim() : "";
  if (href && !isInternalHref(href)) return null;
  return { id, text: message, href, active: r.active };
}

/** Banner messages of the stored document, or null when the field is missing or unusable. */
export function parseStoredBanner(data: unknown): HomeBannerMessage[] | null {
  if (!data || typeof data !== "object") return null;
  const banner = (data as Record<string, unknown>).banner;
  if (!banner || typeof banner !== "object") return null;
  const messages = (banner as Record<string, unknown>).messages;
  if (!Array.isArray(messages)) return null;
  return messages
    .slice(0, HOME_CONTENT_LIMITS.messages)
    .map(parseMessage)
    .filter((m): m is HomeBannerMessage => !!m);
}

/** Mail Club copy of the stored document, or null when the field is missing or unusable. */
export function parseStoredMailClub(data: unknown): HomeMailClub | null {
  if (!data || typeof data !== "object") return null;
  const raw = (data as Record<string, unknown>).mailClub;
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const eyebrow = typeof r.eyebrow === "string" ? r.eyebrow.trim() : "";
  const title = typeof r.title === "string" ? r.title.trim() : "";
  const description = typeof r.description === "string" ? r.description.trim() : "";
  const ctaLabel = typeof r.ctaLabel === "string" ? r.ctaLabel.trim() : "";
  const ctaHref = typeof r.ctaHref === "string" ? r.ctaHref.trim() : "";
  if (!title || title.length > HOME_CONTENT_LIMITS.title) return null;
  if (!description || description.length > HOME_CONTENT_LIMITS.description) return null;
  if (!ctaLabel || ctaLabel.length > HOME_CONTENT_LIMITS.ctaLabel) return null;
  if (!isInternalHref(ctaHref)) return null;
  if (eyebrow.length > HOME_CONTENT_LIMITS.eyebrow) return null;
  return { eyebrow, title, description, ctaLabel, ctaHref };
}

export type HomeContentValidation =
  | { ok: true; banner: HomeBannerMessage[]; mailClub: HomeMailClub }
  | { ok: false; errors: Record<string, string> };

/** Admin form → stored banner and Mail Club. Errors keyed `banner`, `<id>.text`, `mailClub.title`, … */
export function validateHomeContent(raw: unknown): HomeContentValidation {
  const errors: Record<string, string> = {};
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const banner: HomeBannerMessage[] = [];
  const seen = new Set<string>();

  const list = input.banner;
  if (!Array.isArray(list)) {
    errors.banner = "Données illisibles : rechargez la page.";
  } else if (list.length > HOME_CONTENT_LIMITS.messages) {
    errors.banner = `${HOME_CONTENT_LIMITS.messages} messages au maximum.`;
  } else {
    for (const item of list) {
      const s = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      const id = text(s.id);
      if (!MESSAGE_ID_PATTERN.test(id) || seen.has(id)) {
        errors.banner = "Un message est illisible : rechargez la page.";
        continue;
      }
      seen.add(id);
      const err = (field: string, message: string) => (errors[`${id}.${field}`] = message);

      const message = text(s.text);
      if (!message) err("text", "Le texte est obligatoire.");
      else if (message.length > HOME_CONTENT_LIMITS.text) err("text", `${HOME_CONTENT_LIMITS.text} caractères au maximum.`);

      const href = text(s.href);
      if (href && !isInternalHref(href)) err("href", "Indiquez un chemin du site, par exemple /categories/stickers.");

      if (typeof s.active !== "boolean") err("active", "Valeur illisible.");

      if (Object.keys(errors).some((k) => k.startsWith(`${id}.`))) continue;
      banner.push({ id, text: message, href, active: s.active as boolean });
    }
  }

  const club = (input.mailClub && typeof input.mailClub === "object" ? input.mailClub : {}) as Record<string, unknown>;
  const eyebrow = text(club.eyebrow);
  const title = text(club.title);
  const description = text(club.description);
  const ctaLabel = text(club.ctaLabel);
  const ctaHref = text(club.ctaHref);
  if (eyebrow.length > HOME_CONTENT_LIMITS.eyebrow) errors["mailClub.eyebrow"] = `${HOME_CONTENT_LIMITS.eyebrow} caractères au maximum.`;
  if (!title) errors["mailClub.title"] = "Le titre est obligatoire.";
  else if (title.length > HOME_CONTENT_LIMITS.title) errors["mailClub.title"] = `${HOME_CONTENT_LIMITS.title} caractères au maximum.`;
  if (!description) errors["mailClub.description"] = "Le texte est obligatoire.";
  else if (description.length > HOME_CONTENT_LIMITS.description) errors["mailClub.description"] = `${HOME_CONTENT_LIMITS.description} caractères au maximum.`;
  if (!ctaLabel) errors["mailClub.ctaLabel"] = "Le texte du bouton est obligatoire.";
  else if (ctaLabel.length > HOME_CONTENT_LIMITS.ctaLabel) errors["mailClub.ctaLabel"] = `${HOME_CONTENT_LIMITS.ctaLabel} caractères au maximum.`;
  if (!ctaHref) errors["mailClub.ctaHref"] = "Le lien du bouton est obligatoire.";
  else if (!isInternalHref(ctaHref)) errors["mailClub.ctaHref"] = "Indiquez un chemin du site, par exemple /infos/mail-club.";

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, banner, mailClub: { eyebrow, title, description, ctaLabel, ctaHref } };
}

/** Active messages, in order, in the shape of the home banner. */
export function toPromoMessages(messages: readonly HomeBannerMessage[]): PromoMessage[] {
  return messages.filter((m) => m.active).map((m) => ({ id: m.id, text: m.text, ...(m.href ? { link: { href: m.href } } : {}) }));
}
