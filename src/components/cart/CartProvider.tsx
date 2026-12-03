"use client";

import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cartStateAction, mergeGuestCartAction, saveAccountCartAction, type CartWriteResult } from "@/app/panier/cart-actions";
import { CART_LIMITS, lineKey, sanitizeCartItems } from "@/lib/cart/items";
import { isMergeId, rebaseCartEdits } from "@/lib/cart/sync";
import type { CartItem } from "@/lib/cart/types";

/**
 * Two separate carts:
 * - guest (not signed in): kept in this browser only (localStorage), never sent anywhere but the pricing action;
 * - account (signed in): kept by the server in users/{uid}/cart/current, the same on every device.
 *
 * The owner comes from the server (the session cookie is httpOnly). Until it is known,
 * `ready` stays false and nothing is shown or saved. Every account write carries the
 * owner it was made for: the server refuses it when the session changed, and a local
 * epoch drops saves still queued after a sign-out or an account change.
 * Each save carries the server revision it was made on: when another tab or device
 * wrote in between, the server refuses it and this tab replays its own edits on the
 * newer cart (rebaseCartEdits), so independent edits never overwrite each other.
 * At sign-in the guest cart is merged into the account cart (idempotent per mergeId)
 * and removed from the browser only once the server has confirmed the merge.
 * Prices are always computed by the server (see app/panier/actions.ts).
 */
type CartContextValue = {
  items: CartItem[];
  /** Units in the cart (shown on the header icon). */
  count: number;
  /** False until the owner of the cart (guest or account) is known and its cart loaded. */
  ready: boolean;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Replaces the whole cart (e.g. with the quantities accepted by the server). */
  replaceAll: (items: CartItem[]) => void;
  /** Call after a successful sign-in: loads the account cart and merges the guest cart into it. */
  signedIn: () => void;
  /** Call when a sign-out starts: the account cart leaves the screen at once, queued saves are dropped. */
  signedOut: () => void;
};

/** undefined: not known yet; null: guest; string: uid of the signed-in account. */
type Owner = undefined | null | string;
type GuestCart = { items: CartItem[]; mergeId: string };

const GUEST_KEY = "dourya-cart-guest-v1";
/** Former single cart shared by everyone using the browser: its owner cannot be known, it is dropped, never given to an account. */
const LEGACY_KEYS = ["dourya-cart-v2"];
const AUTH_CHANNEL = "dourya-auth";
const SAVE_DELAY_MS = 400;
const RETRY_DELAY_MS = 5_000;
const REFRESH_MIN_INTERVAL_MS = 5_000;

const CartContext = createContext<CartContextValue | null>(null);

function newMergeId(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

function readGuest(): GuestCart {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    return { items: sanitizeCartItems(data.items), mergeId: isMergeId(data.mergeId) ? data.mergeId : newMergeId() };
  } catch {
    return { items: [], mergeId: newMergeId() }; // Storage unavailable or corrupted: empty cart.
  }
}

/** Each version of the guest cart gets a new mergeId, so a newer version is merged even if an older one was. */
function writeGuest(items: CartItem[]): void {
  try {
    if (items.length === 0) window.localStorage.removeItem(GUEST_KEY);
    else window.localStorage.setItem(GUEST_KEY, JSON.stringify({ items, mergeId: newMergeId() }));
  } catch {
    // Ignore storage errors (private mode): the cart still works for this tab.
  }
}

/** Removes the guest cart only if it is still the version the server merged. */
function dropMergedGuest(mergeId: string): void {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (raw && (JSON.parse(raw) as { mergeId?: unknown }).mergeId === mergeId) window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // ignored
  }
}

/** Reads the pathname under its own <Suspense>, so the root layout stays prerenderable. */
function NavigationWatch({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onNavigate();
  }, [pathname, onNavigate]);
  return null;
}

function dropLegacyCarts(): void {
  try {
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
  } catch {
    // ignored
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  const owner = useRef<Owner>(undefined);
  const current = useRef<CartItem[]>([]);
  /** Bumped at every owner change: any save queued for an older epoch is dropped. */
  const epoch = useRef(0);
  /** Only the latest owner check applies its result. */
  const resolveSeq = useRef(0);
  const lastResolve = useRef(0);
  /** Local account-cart edits not yet confirmed by the server. */
  const dirty = useRef(false);
  /** Last account cart known from the server, and its revision. */
  const base = useRef<CartItem[]>([]);
  const rev = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const channel = useRef<BroadcastChannel | null>(null);
  const announceOnNavigation = useRef(false);
  const resolveRef = useRef<() => Promise<void>>(async () => undefined);
  const flushRef = useRef<() => void>(() => undefined);

  const show = useCallback((next: CartItem[]) => {
    current.current = next;
    setItems(next);
  }, []);

  const switchOwner = useCallback(
    (next: Owner) => {
      owner.current = next;
      epoch.current += 1;
      dirty.current = false;
      base.current = [];
      rev.current = 0;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = null;
      show([]);
      setReady(false);
    },
    [show],
  );

  const scheduleSave = useCallback((delay: number) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushRef.current(), delay);
  }, []);

  /** Takes a newer server cart; local edits not saved yet are replayed on it. */
  const adopt = useCallback(
    (items: CartItem[], revision: number) => {
      const next = dirty.current ? rebaseCartEdits(base.current, current.current, items) : items;
      base.current = items;
      rev.current = revision;
      show(next);
      if (dirty.current) scheduleSave(0);
    },
    [show, scheduleSave],
  );

  const flush = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const uid = owner.current;
    const at = epoch.current;
    if (typeof uid !== "string" || !dirty.current) return;
    saveChain.current = saveChain.current.then(async () => {
      if (at !== epoch.current || !dirty.current) return;
      const sent = current.current;
      const result: CartWriteResult = await saveAccountCartAction(uid, sent, rev.current).catch(() => ({ ok: false, reason: "failed" }) as const);
      if (at !== epoch.current) return;
      if (result.ok) {
        base.current = result.items;
        rev.current = result.rev;
        if (current.current === sent) dirty.current = false;
      } else if (result.reason === "conflict") {
        adopt(result.items, result.rev); // another tab or device saved first
      } else if (result.reason === "owner_changed") {
        void resolveRef.current();
      } else if (!saveTimer.current) {
        saveTimer.current = setTimeout(() => flushRef.current(), RETRY_DELAY_MS);
      }
    });
  }, [adopt]);

  const resolve = useCallback(async () => {
    const seq = ++resolveSeq.current;
    lastResolve.current = Date.now();
    let state;
    try {
      state = await cartStateAction();
    } catch {
      return; // Server unreachable: keep what is shown, try again on the next focus.
    }
    if (seq !== resolveSeq.current) return;

    if (state.owner === null) {
      if (owner.current !== null) switchOwner(null);
      show(readGuest().items);
      setReady(true);
      return;
    }

    const uid = state.owner;
    const same = owner.current === uid;
    if (!same) switchOwner(uid);
    const at = epoch.current;
    let next = state.items;
    let nextRev = state.rev;
    const guest = readGuest();
    if (guest.items.length > 0) {
      const merged = await mergeGuestCartAction(uid, guest.items, guest.mergeId).catch(() => null);
      if (seq !== resolveSeq.current || at !== epoch.current) return;
      if (merged?.ok) {
        next = merged.items;
        nextRev = merged.rev;
        dropMergedGuest(guest.mergeId);
      } else if (merged?.reason === "owner_changed") {
        void resolveRef.current();
        return;
      }
      // Other failures: the guest cart stays in the browser and is merged at the next check.
    }
    // Same account with local edits not yet saved: they are replayed on the server cart.
    adopt(next, nextRev);
    setReady(true);
  }, [adopt, show, switchOwner]);

  useEffect(() => {
    resolveRef.current = resolve;
    flushRef.current = flush;
  }, [resolve, flush]);

  useEffect(() => {
    dropLegacyCarts();
    // First check of the owner, after the effect (the state changes once the server has answered).
    void Promise.resolve().then(() => resolve());

    const refresh = () => {
      if (Date.now() - lastResolve.current >= REFRESH_MIN_INTERVAL_MS) void resolve();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
      else flush(); // leaving the page: send pending edits now
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== GUEST_KEY && e.key !== null) return;
      if (owner.current === null) show(readGuest().items);
      else if (typeof owner.current === "string") void resolve(); // another tab is a guest: the session may have ended
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel(AUTH_CHANNEL);
      channel.current.onmessage = () => void resolve();
    }
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("storage", onStorage);
      channel.current?.close();
      channel.current = null;
    };
  }, [resolve, flush, show]);

  // The sign-out form redirects when the server has cleared the session: tell the other tabs then.
  const onNavigate = useCallback(() => {
    if (!announceOnNavigation.current) return;
    announceOnNavigation.current = false;
    channel.current?.postMessage("auth-changed");
  }, []);

  const commit = useCallback(
    (update: (prev: CartItem[]) => CartItem[]) => {
      const who = owner.current;
      if (who === undefined) return; // owner unknown: nothing is changed or saved
      const next = sanitizeCartItems(update(current.current));
      show(next);
      if (who === null) {
        writeGuest(next);
        return;
      }
      dirty.current = true;
      scheduleSave(SAVE_DELAY_MS);
    },
    [show, scheduleSave],
  );

  const signedIn = useCallback(() => {
    void resolve().then(() => channel.current?.postMessage("auth-changed"));
  }, [resolve]);

  const signedOut = useCallback(() => {
    resolveSeq.current += 1; // a check still running must not bring the account cart back
    switchOwner(null);
    show(readGuest().items);
    setReady(true);
    announceOnNavigation.current = true;
  }, [show, switchOwner]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      // Same line (product + variant + personalisation) is combined by sanitizeCartItems.
      add: (item, quantity = 1) => commit((prev) => [...prev, { ...item, quantity }]),
      setQuantity: (key, quantity) =>
        commit((prev) =>
          prev
            .map((i) => (lineKey(i) === key ? { ...i, quantity: Math.min(Math.floor(quantity), CART_LIMITS.maxQuantity) } : i))
            .filter((i) => i.quantity > 0),
        ),
      remove: (key) => commit((prev) => prev.filter((i) => lineKey(i) !== key)),
      clear: () => commit(() => []),
      replaceAll: (next) => commit(() => next),
      signedIn,
      signedOut,
    }),
    [items, ready, commit, signedIn, signedOut],
  );

  return (
    <CartContext.Provider value={value}>
      <Suspense fallback={null}>
        <NavigationWatch onNavigate={onNavigate} />
      </Suspense>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
