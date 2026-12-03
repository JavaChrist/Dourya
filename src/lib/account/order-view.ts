import type { ShippingAddress } from "@/lib/commerce-types";
import type { FulfilmentStatus, PaymentStatus } from "@/lib/orders/types";

/**
 * What the customer area shows of an order. Read from the stored order
 * (OrderRecord: `productName`, `variantName`, `paymentStatus`, `fulfilmentStatus`),
 * the same fields the admin shows, so the two never drift apart.
 */
export type CustomerOrderLine = {
  productName: string;
  variantName: string | null;
  quantity: number;
  /** Line total as paid (personalisation surcharge included). */
  totalCents: number;
  personalisation: { label: string; text: string } | null;
};

export type CustomerOrder = {
  id: string;
  statusLabel: string;
  lines: CustomerOrderLine[];
  shippingCents: number;
  totalCents: number;
  shippingAddress: ShippingAddress | null;
  createdAt: string | null;
};

const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  draft: "En attente de paiement",
  awaiting_payment: "En attente de paiement",
  paid: "Payée",
  cancelled: "Annulée",
  expired: "Annulée",
  failed: "Paiement refusé",
  partially_refunded: "Remboursée en partie",
  refunded: "Remboursée",
};

const FULFILMENT_LABEL: Record<FulfilmentStatus, string> = {
  to_produce: "En préparation",
  preparing: "En préparation",
  ready: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  returned: "Retournée",
};

/** A refund or a failed payment wins over the parcel's progress; a paid order shows where the parcel is. */
export function customerStatusLabel(payment: unknown, fulfilment: unknown): string {
  const p = typeof payment === "string" && payment in PAYMENT_LABEL ? (payment as PaymentStatus) : null;
  const f = typeof fulfilment === "string" && fulfilment in FULFILMENT_LABEL ? (fulfilment as FulfilmentStatus) : null;
  if (p === "paid" && f) return FULFILMENT_LABEL[f];
  return p ? PAYMENT_LABEL[p] : "En cours de traitement";
}

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const cents = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function toLine(raw: unknown): CustomerOrderLine {
  const l = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const quantity = cents(l.quantity);
  const p = l.personalisation && typeof l.personalisation === "object" ? (l.personalisation as Record<string, unknown>) : null;
  const personalisationText = p ? text(p.text) : "";
  return {
    productName: text(l.productName) || "Article",
    variantName: text(l.variantName) || null,
    quantity,
    totalCents: typeof l.lineTotalCents === "number" ? l.lineTotalCents : cents(l.unitPriceCents) * quantity,
    personalisation: personalisationText ? { label: text(p?.label) || "Personnalisation", text: personalisationText } : null,
  };
}

export function toCustomerOrder(id: string, d: Record<string, unknown>, createdAt: string | null): CustomerOrder {
  return {
    id,
    statusLabel: customerStatusLabel(d.paymentStatus, d.fulfilmentStatus),
    lines: Array.isArray(d.lines) ? d.lines.map(toLine) : [],
    shippingCents: cents(d.shippingCents),
    totalCents: cents(d.totalCents),
    shippingAddress: d.shippingAddress && typeof d.shippingAddress === "object" ? (d.shippingAddress as ShippingAddress) : null,
    createdAt,
  };
}

/** « Blindbox Chaton mystère (Modèle 1) », as in the admin and the e-mails. */
export function lineTitle(l: Pick<CustomerOrderLine, "productName" | "variantName">): string {
  return l.variantName ? `${l.productName} (${l.variantName})` : l.productName;
}
