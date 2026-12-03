"use client";

import { useActionState, useState, type MouseEvent } from "react";
import { Trash2, X } from "lucide-react";
import { deleteCategoryAction, deleteProductAction } from "@/app/admin/catalogue/actions";
import type { FormState } from "@/app/mon-compte/actions";
import { FormMessage } from "@/components/account/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";

const idle: FormState = { status: "idle" };

type Props = {
  kind: "category" | "product";
  id: string;
  name: string;
  /** Why it cannot be deleted now (computed on the server, checked again by the action): shown instead of the confirmation. */
  blocked?: string | null;
  /** "icon": the small X of a list. "button": « Supprimer » on the fiche (then back to the list). */
  variant?: "icon" | "button";
};

const TEXT = {
  category: {
    title: "Supprimer cette rubrique ?",
    message: (name: string) => `« ${name} » sera supprimée définitivement. Cette action ne peut pas être annulée.`,
  },
  product: {
    title: "Supprimer cette fiche ?",
    message: (name: string) =>
      `« ${name} » et ses photos seront supprimées définitivement. Les commandes déjà passées gardent leur nom et leur prix. Cette action ne peut pas être annulée.`,
  },
} as const;

/** Deletion of a rubrique or a fiche created in the admin, always after a confirmation. */
export function DeleteButton({ kind, id, name, blocked, variant = "icon" }: Props) {
  const [state, action, pending] = useActionState(kind === "category" ? deleteCategoryAction : deleteProductAction, idle);
  const [notice, setNotice] = useState<string | null>(null);
  const [ask, confirmDialog] = useConfirm();
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (blocked) {
      setNotice(blocked);
      return;
    }
    setNotice(null);
    const button = e.currentTarget;
    void ask({ title: TEXT[kind].title, message: TEXT[kind].message(name), confirmLabel: "Supprimer", tone: "danger" }).then((ok) => {
      if (ok) button.form?.requestSubmit(button);
    });
  };
  const label = kind === "category" ? `Supprimer la rubrique ${name}` : `Supprimer la fiche ${name}`;
  const shown: FormState = notice ? { status: "error", message: notice } : state;
  return (
    <form action={action} className={variant === "icon" ? "contents" : "space-y-3"}>
      <input type="hidden" name={kind === "category" ? "categoryId" : "productId"} value={id} />
      {variant === "button" && <input type="hidden" name="from" value="fiche" />}
      {confirmDialog}
      {variant === "icon" ? (
        <button
          type="submit"
          onClick={onClick}
          disabled={pending}
          aria-label={label}
          title={label}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-pink-strong/10 hover:text-pink-strong disabled:cursor-wait disabled:opacity-60"
        >
          <X aria-hidden className="size-5" />
        </button>
      ) : (
        <button
          type="submit"
          onClick={onClick}
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-pink-strong/40 bg-white px-5 font-semibold text-pink-strong transition hover:border-pink-strong disabled:cursor-wait disabled:opacity-60"
        >
          <Trash2 aria-hidden className="size-4" />
          Supprimer la fiche
        </button>
      )}
      {(shown.status === "error" || variant === "button") && (
        <div className={variant === "icon" ? "basis-full" : undefined}>
          <FormMessage state={shown} />
        </div>
      )}
    </form>
  );
}
