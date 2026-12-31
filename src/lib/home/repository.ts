import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { catalogAdminEnabled } from "@/lib/catalog/admin-gate";
import { adminDb } from "@/lib/firebase/admin-db";
import { errorCode, logEvent } from "@/lib/log";
import { parseStoredCarousels, type HomeCarousels } from "./carousels";
import { parseStoredBanner, parseStoredMailClub, type HomeBannerMessage, type HomeMailClub } from "./content";

/**
 * Home composed in Admin → Accueil: one document, settings/home
 * (refused to clients by firestore.rules, catch-all). Read and written only
 * where the admin is open (admin-gate.ts: dourya.fr, the stripe-test preview,
 * local emulators); elsewhere the home keeps src/data/home.ts.
 *
 * Carousels, banner messages and the Mail Club block live on the same
 * document. An older document that only has the carousels still works: the
 * banner and the Mail Club then keep src/data/home.ts until they are saved.
 */
export const HOME_TAG = "home";
const doc = () => adminDb().collection("settings").doc("home");

export type StoredHome = {
  carousels: HomeCarousels | null;
  banner: HomeBannerMessage[] | null;
  mailClub: HomeMailClub | null;
  updatedAt: string | null;
};

function parseHomeDoc(data: unknown): Omit<StoredHome, "updatedAt"> {
  return {
    carousels: parseStoredCarousels(data),
    banner: parseStoredBanner(data),
    mailClub: parseStoredMailClub(data),
  };
}

/** Fresh read for the admin page: stored fields and when they were saved, or null. */
export async function readHomeSettings(): Promise<StoredHome | null> {
  const snap = await doc().get();
  if (!snap.exists) return null;
  const parsed = parseHomeDoc(snap.data());
  if (!parsed.carousels && !parsed.banner && !parsed.mailClub) return null;
  const at = snap.get("updatedAt");
  return { ...parsed, updatedAt: typeof at === "string" ? at : null };
}

/** Fresh read of the stored carousels, or null. Used by the catalogue deletion checks. */
export async function readHomeCarousels(): Promise<{ carousels: HomeCarousels; updatedAt: string | null } | null> {
  const stored = await readHomeSettings();
  if (!stored?.carousels) return null;
  return { carousels: stored.carousels, updatedAt: stored.updatedAt };
}

/** Cached read for the home page. The admin actions expire the "home" tag after each write. */
async function cachedHomeSettings(): Promise<StoredHome | null> {
  "use cache";
  cacheTag(HOME_TAG);
  cacheLife("max");
  return await readHomeSettings();
}

/** Stored home fields, or null (keep home.ts): admin closed here, nothing stored, or the read failed. */
export async function homeSettingsForShop(): Promise<StoredHome | null> {
  if (!catalogAdminEnabled(process.env)) return null;
  try {
    return await cachedHomeSettings();
  } catch (error) {
    logEvent("home_carousels_read_error", { code: errorCode(error) });
    return null;
  }
}

/** Carousels for the home page, or null (keep home.ts). */
export async function homeCarouselsForShop(): Promise<HomeCarousels | null> {
  return (await homeSettingsForShop())?.carousels ?? null;
}

export type HomeSave = {
  carousels: HomeCarousels;
  banner: HomeBannerMessage[];
  mailClub: HomeMailClub;
};

const carouselFields = (carousels: HomeCarousels) => ({
  hero: carousels.hero.map((s) => ({ ...s, image: { ...s.image } })),
  selection: carousels.selection.map((s) => ({ ...s, image: { ...s.image } })),
});

/** Replaces the whole document. The caller has validated the payload. Records who (uid) and when. */
export async function saveHomeSettings(value: HomeSave, adminUid: string, now = new Date()): Promise<void> {
  await doc().set({
    ...carouselFields(value.carousels),
    banner: { messages: value.banner.map((m) => ({ ...m })) },
    mailClub: { ...value.mailClub },
    updatedAt: now.toISOString(),
    updatedBy: adminUid,
  });
}

/** Writes only the carousels (catalogue deletion tests). Banner and Mail Club of an existing document are kept. */
export async function saveHomeCarousels(carousels: HomeCarousels, adminUid: string, now = new Date()): Promise<void> {
  await doc().set(
    {
      ...carouselFields(carousels),
      updatedAt: now.toISOString(),
      updatedBy: adminUid,
    },
    { merge: true },
  );
}

/** Back to the home of the code (src/data/home.ts). */
export async function resetHomeSettings(): Promise<void> {
  await doc().delete();
}

/** @deprecated Use resetHomeSettings. Kept so existing imports keep working. */
export const resetHomeCarousels = resetHomeSettings;
