import "server-only";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { isMetropolitanFrancePostcode } from "@/lib/account/validation";
import { adminDb } from "@/lib/firebase/admin-db";
import { LIVE_STATUSES, type InvoiceView, type ShippingAddress, type SubscriptionStatus, type SubscriptionView } from "@/lib/payments/stripe-subscriptions";
import { canMarkPackSent } from "@/lib/withdrawals/blocking";
import { withdrawalDocId } from "@/lib/withdrawals/eligibility";

/**
 * Mail Club data, written by the server only (Admin SDK; refused to the
 * browser by firestore.rules). Always a copy of what Stripe says, re-read at
 * Stripe before each write: Stripe stays the source of truth for payments.
 *
 * subscriptions/{subscriptionId}     uid, status, period end, cancellation, delivery address
 * mailClubAddresses/{customerId}     delivery address validated on dourya.fr before payment
 * mailClubDeliveries/{invoiceId}     one pack to send per paid invoice ("to_send" -> "sent")
 *
 * The delivery address is the exception to "copy of Stripe": it is entered and
 * validated on dourya.fr (metropolitan France), saved here before the Stripe
 * page opens, and never replaced by an address Stripe returns later. An
 * address that differs at Stripe only raises an alert in the admin.
 * mailClubPacks/{YYYY-MM}           the monthly fiches (packs-repository.ts)
 *
 * livemode (Stripe's mode) is stored on both: false = TEST (Stripe test key,
 * no real payment). TEST data is shown apart in the admin, never counted as a
 * real subscriber and never marked as posted. A document never changes mode.
 * Documents written before the field existed count as real (none on dourya.fr).
 */

export type StoredSubscription = {
  id: string;
  uid: string;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  priceCents: number | null;
  shipping: ShippingAddress | null;
  /** True when the address was validated on dourya.fr before payment. */
  shippingValidated: boolean;
  /** Something to check by hand about the address (shown in the admin), or null. */
  addressAlert: AddressAlert;
  createdAt: string | null;
  updatedAt: string | null;
  /** TEST subscription (Stripe test mode). */
  test: boolean;
};

export type Delivery = {
  id: string;
  subscriptionId: string;
  uid: string;
  amountCents: number;
  paidAt: string | null;
  shipping: ShippingAddress | null;
  addressAlert: AddressAlert;
  status: "to_send" | "sent";
  sentAt: string | null;
  /** TEST pack (paid in Stripe test mode): never to post. */
  test: boolean;
};

/**
 * stripe_changed: Stripe holds another address than the validated one (kept);
 * outside_zone: an address from before validation, outside metropolitan France.
 */
export type AddressAlert = "stripe_changed" | "outside_zone" | null;

const subscriptions = () => adminDb().collection("subscriptions");
const validatedAddresses = () => adminDb().collection("mailClubAddresses");
const deliveries = () => adminDb().collection("mailClubDeliveries");

const iso = (v: unknown): string | null => (v instanceof Timestamp ? v.toDate().toISOString() : null);
const isTest = (d: DocumentData) => d.livemode === false;
const fromUnix = (sec: number | null) => (sec === null ? null : Timestamp.fromMillis(sec * 1000));

const alertOf = (v: unknown): AddressAlert => (v === "stripe_changed" || v === "outside_zone" ? v : null);

/** Delivery zone of the shop: metropolitan France, Corsica included. */
export const inDeliveryZone = (s: ShippingAddress) => s.country === "FR" && isMetropolitanFrancePostcode(s.postalCode);

const norm = (v: string | undefined) => (v ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
export const sameAddress = (a: ShippingAddress, b: ShippingAddress) =>
  (["name", "line1", "line2", "postalCode", "city", "country"] as const).every((k) => norm(a[k]) === norm(b[k]));

function toSubscription(id: string, d: DocumentData): StoredSubscription {
  return {
    id,
    uid: d.uid,
    status: d.status,
    currentPeriodEnd: iso(d.currentPeriodEnd),
    cancelAtPeriodEnd: d.cancelAtPeriodEnd === true,
    priceCents: typeof d.priceCents === "number" ? d.priceCents : null,
    shipping: d.shipping ?? null,
    shippingValidated: d.shippingValidated === true,
    addressAlert: alertOf(d.addressAlert),
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
    test: isTest(d),
  };
}

function toDelivery(id: string, d: DocumentData): Delivery {
  return {
    id,
    subscriptionId: d.subscriptionId,
    uid: d.uid,
    amountCents: d.amountCents,
    paidAt: iso(d.paidAt),
    shipping: d.shipping ?? null,
    addressAlert: alertOf(d.addressAlert),
    status: d.status === "sent" ? "sent" : "to_send",
    sentAt: iso(d.sentAt),
    test: isTest(d),
  };
}

/**
 * Saves the address validated on dourya.fr for the Stripe customer created
 * just before the payment page. Written once: a retry with the same customer
 * (idempotent creation) changes nothing; a customer of another account is refused.
 */
export async function saveValidatedAddress(customerId: string, uid: string, shipping: ShippingAddress, livemode: boolean, now: Date): Promise<boolean> {
  const ref = validatedAddresses().doc(customerId);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return snap.get("uid") === uid;
    tx.create(ref, { uid, shipping, livemode, createdAt: Timestamp.fromDate(now) });
    return true;
  });
}

/** The address to deliver, and what to check by hand. */
function deliveryAddress(view: SubscriptionView, stored: DocumentData | undefined, validated: ShippingAddress | null) {
  const kept: ShippingAddress | null = validated ?? (stored?.shippingValidated === true ? (stored.shipping ?? null) : null);
  if (kept) {
    // Validated before payment: Stripe never replaces it.
    const alert: AddressAlert = view.shipping && !sameAddress(view.shipping, kept) ? "stripe_changed" : null;
    return { shipping: kept, shippingValidated: true, addressAlert: alert };
  }
  // Subscription started before the validation existed: last address known (Stripe's, else the stored one).
  const shipping: ShippingAddress | null = view.shipping ?? stored?.shipping ?? null;
  return { shipping, shippingValidated: false, addressAlert: (shipping && !inDeliveryZone(shipping) ? "outside_zone" : null) as AddressAlert };
}

/**
 * Saves the state just read at Stripe. A subscription that does not carry the
 * uid set by this server is never stored. The uid and the mode (TEST / real)
 * of a stored subscription never change. The delivery address is the one
 * validated on dourya.fr (see deliveryAddress). Returns false when nothing was stored.
 */
export async function saveSubscription(view: SubscriptionView, now: Date): Promise<boolean> {
  if (!view.uid) return false;
  const uid = view.uid;
  const ref = subscriptions().doc(view.id);
  const validatedRef = view.customerId ? validatedAddresses().doc(view.customerId) : null;
  return adminDb().runTransaction(async (tx) => {
    const [snap, validatedSnap] = await Promise.all([tx.get(ref), validatedRef ? tx.get(validatedRef) : Promise.resolve(null)]);
    if (snap.exists && snap.get("uid") !== uid) return false;
    if (snap.exists && typeof snap.get("livemode") === "boolean" && snap.get("livemode") !== view.livemode) return false;
    const at = Timestamp.fromDate(now);
    // Only an address saved for this same account and mode counts as validated.
    const validated =
      validatedSnap?.exists && validatedSnap.get("uid") === uid && validatedSnap.get("livemode") === view.livemode ? (validatedSnap.get("shipping") as ShippingAddress) : null;
    const address = deliveryAddress(view, snap.data(), validated);
    tx.set(
      ref,
      {
        uid,
        customerId: view.customerId,
        status: view.status,
        currentPeriodEnd: fromUnix(view.currentPeriodEnd),
        cancelAtPeriodEnd: view.cancelAtPeriodEnd,
        priceCents: view.priceCents,
        livemode: view.livemode,
        // An address no longer known is never erased (the last known one stays).
        ...(address.shipping ? { shipping: address.shipping } : {}),
        shippingValidated: address.shippingValidated,
        addressAlert: address.addressAlert,
        updatedAt: at,
        ...(snap.exists ? {} : { createdAt: at }),
      },
      { merge: true },
    );
    return true;
  });
}

/**
 * One pack per paid invoice: a repeated event changes nothing. Returns "created" or "exists".
 * The pack takes the address stored on the subscription (validated on dourya.fr), never
 * Stripe's; it is frozen in the pack, so a later change never moves a pack already paid.
 */
export async function recordDelivery(invoice: InvoiceView, subscription: SubscriptionView, now: Date): Promise<"created" | "exists"> {
  const ref = deliveries().doc(invoice.id);
  const subRef = subscriptions().doc(subscription.id);
  return adminDb().runTransaction(async (tx) => {
    const [snap, sub] = await Promise.all([tx.get(ref), tx.get(subRef)]);
    if (snap.exists) return "exists";
    const stored = sub.exists && sub.get("uid") === subscription.uid ? sub.data()! : null;
    tx.create(ref, {
      subscriptionId: subscription.id,
      uid: subscription.uid,
      amountCents: invoice.amountPaidCents,
      paidAt: fromUnix(invoice.paidAt) ?? Timestamp.fromDate(now),
      shipping: stored?.shipping ?? null,
      addressAlert: alertOf(stored?.addressAlert),
      status: "to_send",
      livemode: invoice.livemode && subscription.livemode,
      createdAt: Timestamp.fromDate(now),
    });
    return "created";
  });
}

export async function getSubscription(id: string): Promise<StoredSubscription | null> {
  const snap = await subscriptions().doc(id).get();
  return snap.exists ? toSubscription(snap.id, snap.data()!) : null;
}

/** The customer's current subscription: a live one first, otherwise the most recent. */
export async function getUserSubscription(uid: string): Promise<StoredSubscription | null> {
  const snap = await subscriptions().where("uid", "==", uid).limit(20).get();
  const list = snap.docs.map((d) => toSubscription(d.id, d.data()));
  const rank = (s: StoredSubscription) => (LIVE_STATUSES.includes(s.status) ? 1 : 0);
  list.sort((a, b) => rank(b) - rank(a) || (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  return list[0] ?? null;
}

/** Every Mail Club subscription of the customer (GDPR export), most recent first. */
/** A customer's subscriptions, newest first. `max: null` reads them all (GDPR export). */
export async function listUserSubscriptions(uid: string, max: number | null = 20): Promise<StoredSubscription[]> {
  const query = subscriptions().where("uid", "==", uid);
  const snap = await (max === null ? query : query.limit(max)).get();
  return snap.docs.map((d) => toSubscription(d.id, d.data())).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/**
 * Addresses the customer validated on dourya.fr before a Mail Club payment, newest
 * first (GDPR export). Includes those of abandoned payments, which have no subscription.
 */
export async function listUserValidatedAddresses(uid: string): Promise<{ customerId: string; shipping: ShippingAddress | null; test: boolean; createdAt: string | null }[]> {
  const snap = await validatedAddresses().where("uid", "==", uid).get();
  return snap.docs
    .map((d) => ({ customerId: d.id, shipping: (d.get("shipping") as ShippingAddress | undefined) ?? null, test: isTest(d.data()), createdAt: iso(d.get("createdAt")) }))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** A customer's packs, newest first. `max: null` reads them all (GDPR export). */
export async function listUserDeliveries(uid: string, max: number | null = 100): Promise<Delivery[]> {
  const query = deliveries().where("uid", "==", uid);
  const snap = await (max === null ? query : query.limit(max)).get();
  return snap.docs.map((d) => toDelivery(d.id, d.data())).sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
}

export async function listSubscriptions(): Promise<StoredSubscription[]> {
  const snap = await subscriptions().limit(500).get();
  return snap.docs.map((d) => toSubscription(d.id, d.data())).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export async function listDeliveries(status: Delivery["status"]): Promise<Delivery[]> {
  const snap = await deliveries().where("status", "==", status).limit(500).get();
  return snap.docs.map((d) => toDelivery(d.id, d.data())).sort((a, b) => (a.paidAt ?? "").localeCompare(b.paidAt ?? ""));
}

export type MarkSentResult = "sent" | "not_found" | "withdrawn";

/**
 * Admin: the pack has been posted. not_found when it does not exist, was already
 * marked or is a TEST pack; withdrawn when the subscriber withdrew (the
 * withdrawal is read in the same transaction, so a click racing it is refused).
 */
export async function markDeliverySent(id: string, adminUid: string, now: Date): Promise<MarkSentResult> {
  const ref = deliveries().doc(id);
  return adminDb().runTransaction(async (tx): Promise<MarkSentResult> => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("status") !== "to_send" || isTest(snap.data()!)) return "not_found";
    const subscriptionId = snap.get("subscriptionId");
    if (typeof subscriptionId === "string" && subscriptionId) {
      const withdrawal = await tx.get(adminDb().collection("withdrawals").doc(withdrawalDocId("mail_club", subscriptionId)));
      if (!canMarkPackSent("to_send", withdrawal.exists ? withdrawal.get("status") : null)) return "withdrawn";
    }
    tx.update(ref, { status: "sent", sentAt: Timestamp.fromDate(now), sentBy: adminUid });
    return "sent";
  });
}
