/**
 * Seller identity shown on the legal pages (mentions légales, confidentialité,
 * contact, livraison). Values validated by DOURYA on 3 December 2026.
 * The SIREN is pending: while it is empty, "Prêt à ouvrir" blocks the opening.
 */
export const legalIdentity = {
  tradeName: "DOURYA",
  owner: "Lizzie Grohens",
  status: "entrepreneure individuelle (EI)",
  street: "5, rue Maurice Fonvieille",
  city: "31120 Portet-sur-Garonne",
  country: "France",
  email: "contact@dourya.fr",
  /** Shown as written; `phoneHref` is the tel: link. */
  phone: "07 68 14 35 76",
  phoneHref: "+33768143576",
  phoneHours: "du lundi au vendredi, de 10 h à 17 h",
  responseDelay: "sous 2 jours ouvrés",
  /** 9 digits, no spaces. Empty until the registration is received. */
  siren: "",
  vatMention: "TVA non applicable, art. 293 B du CGI",
  publicationDirector: "Lizzie Grohens",
  /** Version date of the confidentiality, legal notice and delivery pages. */
  version: "3 décembre 2026",
} as const;

/** "123 456 789", or null while the SIREN is not known. */
export function formattedSiren(siren: string = legalIdentity.siren): string | null {
  const digits = siren.replace(/\s/g, "");
  return /^\d{9}$/.test(digits) ? digits.replace(/(\d{3})(?=\d)/g, "$1 ") : null;
}

export const legalAddress = `${legalIdentity.street}, ${legalIdentity.city}, ${legalIdentity.country}`;
