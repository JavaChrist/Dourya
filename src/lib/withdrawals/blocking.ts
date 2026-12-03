import type { WithdrawalStatus } from "./eligibility";

/**
 * What a withdrawal does to what is still to post. Pure rules, no I/O: the
 * repositories run them inside their transactions, the pages use the labels.
 *
 * Mail Club: a pack not yet posted when the subscriber withdraws is never
 * posted. Its state is read from the withdrawal itself (nothing is rewritten
 * on the pack), so the history stays as it was and a pack paid before the
 * withdrawal is blocked as well. A resignation (end of period) creates no
 * withdrawal and changes nothing. A pack already posted stays "sent".
 */
export type PackState = "to_send" | "sent" | "withdrawn_pending" | "withdrawn_refunded" | "withdrawn_closed";

export function packState(status: "to_send" | "sent", withdrawal: WithdrawalStatus | null): PackState {
  if (status === "sent") return "sent";
  if (withdrawal === null) return "to_send";
  if (withdrawal === "received") return "withdrawn_pending";
  return withdrawal === "refunded" ? "withdrawn_refunded" : "withdrawn_closed";
}

export const PACK_STATE_LABEL: Record<PackState, string> = {
  to_send: "En préparation",
  sent: "Envoyé",
  withdrawn_pending: "Rétractation — remboursement en attente",
  withdrawn_refunded: "Remboursé",
  withdrawn_closed: "Rétractation clôturée, pas d'envoi",
};

/** Only a pack still to post, for a subscriber who did not withdraw, can be marked sent. */
export const canMarkPackSent = (status: "to_send" | "sent", withdrawal: WithdrawalStatus | null) => packState(status, withdrawal) === "to_send";

/**
 * Shop: while a withdrawal is open ("received"), the order is not shipped. Once
 * the admin has refunded or closed it, the remaining items may go out. A
 * withdrawal made after shipping is a return and blocks nothing.
 */
export const orderShippingBlocked = (withdrawal: WithdrawalStatus | null) => withdrawal === "received";

export const ORDER_SHIPPING_BLOCKED_REASON = "Rétractation reçue : traitez-la (remboursement ou clôture) avant d'expédier la commande.";
