import { isPublicPhotoUrl } from "@/lib/catalog/draft-photo-url";
import type { PromoMessage } from "@/lib/types";

const MESSAGE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** Same photos the home carousels accept: shop files, or a catalogue upload's public route. */
const isMailClubImageSrc = (src: string): boolean =>
  !src.includes("..") &&
  (/^\/images\/products\/[a-z0-9/_.-]+\.(webp|jpg|jpeg|png)$/.test(src) || (isPublicPhotoUrl(src) && /^\/catalogue\/photos\/[a-z0-9-]+\/[a-z0-9]+\.(webp|jpg)$/.test(src)));

const dim = (v: unknown): number | undefined => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= 10_000 ? (v as number) : undefined);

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

export type HomeMailClubImage = { src: string; alt: string; width: number; height: number };

export type HomeMailClub = {
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  /** Absent: the home keeps the pink envelope illustration. */
  image?: HomeMailClubImage;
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
  alt: 200,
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

/** Stored Mail Club photo, or undefined when missing or unusable (the pink illustration then stays). */
function parseMailClubImage(raw: unknown): HomeMailClubImage | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const src = typeof r.src === "string" ? r.src.trim() : "";
  const alt = typeof r.alt === "string" ? r.alt.trim() : "";
  const width = dim(r.width);
  const height = dim(r.height);
  if (!src || !isMailClubImageSrc(src) || !alt || alt.length > HOME_CONTENT_LIMITS.alt || !width || !height) return undefined;
  return { src, alt, width, height };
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
  const image = parseMailClubImage(r.image);
  return { eyebrow, title, description, ctaLabel, ctaHref, ...(image ? { image } : {}) };
}

export type HomeContentValidation =
  | { ok: true; banner: HomeBannerMessage[]; mailClub: HomeMailClub }
  | { ok: false; errors: Record<string, string> };

/**
 * Admin form → stored banner and Mail Club. Errors keyed `banner`, `<id>.text`, `mailClub.title`, …
 * `images` is the catalogue photo map: a Mail Club photo must be one of those, with the stored size.
 */
export function validateHomeContent(raw: unknown, images: ReadonlyMap<string, { width: number; height: number }> = new Map()): HomeContentValidation {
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

  const imageRaw = club.image && typeof club.image === "object" ? (club.image as Record<string, unknown>) : null;
  const imageSrc = imageRaw ? text(imageRaw.src) : "";
  const imageAlt = imageRaw ? text(imageRaw.alt) : "";
  let image: HomeMailClubImage | undefined;
  if (imageSrc) {
    const size = images.get(imageSrc);
    if (!size || !isMailClubImageSrc(imageSrc)) errors["mailClub.image"] = "Cette photo n'existe plus : choisissez-en une autre.";
    if (!imageAlt) errors["mailClub.imageAlt"] = "Décrivez la photo (lu par les lecteurs d'écran).";
    else if (imageAlt.length > HOME_CONTENT_LIMITS.alt) errors["mailClub.imageAlt"] = `${HOME_CONTENT_LIMITS.alt} caractères au maximum.`;
    if (!errors["mailClub.image"] && !errors["mailClub.imageAlt"] && size) image = { src: imageSrc, alt: imageAlt, width: size.width, height: size.height };
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, banner, mailClub: { eyebrow, title, description, ctaLabel, ctaHref, ...(image ? { image } : {}) } };
}

/** Active messages, in order, in the shape of the home banner. */
export function toPromoMessages(messages: readonly HomeBannerMessage[]): PromoMessage[] {
  return messages.filter((m) => m.active).map((m) => ({ id: m.id, text: m.text, ...(m.href ? { link: { href: m.href } } : {}) }));
}
