"use server";

import { refresh } from "next/cache";
import type { FormState } from "@/app/mon-compte/actions";
import { requireAdmin } from "@/lib/auth/dal";
import { catalogAdminEnabled } from "@/lib/catalog/admin-gate";
import { errorCode, logEvent } from "@/lib/log";
import { saveShippingSettings } from "@/lib/orders/repository";
import { allowAction } from "@/lib/security/limit";
import { parseShippingForm } from "@/lib/shipping/form";

/**
 * Admin → Expédition: the flat shipping price of an order. Admin role (again,
 * not only on the page), admin open here (same gate as the catalogue), rate
 * limit, validation, then flatRateCents is merged into settings/shipping.
 * The checkout reads it on the server for every order placed afterwards.
 */
export async function saveShippingAction(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!catalogAdminEnabled(process.env)) return { status: "error", message: "L'administration n'est pas ouverte ici. Rien n'a été enregistré." };
  if (!(await allowAction("catalog:write", admin.uid))) return { status: "error", message: "Trop de modifications d'affilée. Réessayez dans quelques minutes." };
  const parsed = parseShippingForm(form);
  if (!parsed.ok) return { status: "error", message: "Vérifiez les champs signalés. Rien n'a été enregistré.", errors: parsed.errors };
  try {
    await saveShippingSettings(parsed.value.flatRateCents, admin.uid);
  } catch (error) {
    logEvent("shipping_settings_save_failed", { code: errorCode(error) });
    return { status: "error", message: "L'enregistrement n'a pas abouti. Réessayez plus tard." };
  }
  logEvent("shipping_settings_saved", { flatRateCents: parsed.value.flatRateCents });
  refresh();
  return { status: "ok", message: "Expédition enregistrée." };
}
