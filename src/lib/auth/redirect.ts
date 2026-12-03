/**
 * Validates the `next` parameter after sign-in: only a same-site relative path,
 * so a crafted link can never send the user to another site (open redirect).
 */
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value || typeof value !== "string") return fallback;
  if (value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://dourya.local");
    if (url.origin !== "http://dourya.local") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/**
 * The `next` worth keeping when a page asks for a sign-in. The bare account
 * entry (/mon-compte, the header icon) is not one: after signing in, the
 * customer lands on the home page. Deeper pages (an order, the subscription,
 * the data page) are kept so the customer comes back to them.
 */
export function signInNext(path: string): string | null {
  return path === "/mon-compte" || path === "/mon-compte/" ? null : path;
}

/**
 * Where to go after a successful sign-in. An admin is recognised by the role of
 * the account (Firebase custom claim), whatever the form or the device: from the
 * normal /connexion page too, it lands on /admin (or the /admin page it asked
 * for). Customers go back to the page that sent them to sign in (safe `next`,
 * e.g. /mon-compte/commandes or /infos/mail-club), otherwise to the home page.
 */
export function postSignInPath(role: string, next?: string | null): string {
  if (role !== "admin") return safeNext(next);
  const target = safeNext(next, "/admin");
  return target === "/admin" || target.startsWith("/admin/") || target.startsWith("/admin?") ? target : "/admin";
}
