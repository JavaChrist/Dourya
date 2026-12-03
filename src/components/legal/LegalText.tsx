import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { legalIdentity } from "@/config/legal";

/** Shared layout and typography of the static legal pages (same look as the CGV). */
export function LegalArticle({ title, version, children }: { title: string; version?: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-4xl font-semibold text-pink-strong">{title}</h1>
      {version && <p className="mt-3 text-sm text-ink/70">Version du {version}</p>}
      <div className="mt-6 space-y-4 leading-relaxed text-ink">{children}</div>
      <div className="mt-12">
        <ButtonLink href="/" variant="alt" className="border-2 border-secondary">
          Retour à l&apos;accueil
        </ButtonLink>
      </div>
    </article>
  );
}

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="mt-10 scroll-mt-24 font-display text-2xl font-semibold text-pink-strong">
      {children}
    </h2>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 text-lg font-semibold text-ink">{children}</h3>;
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pl-6">{children}</ul>;
}

export function Mail() {
  return (
    <a href={`mailto:${legalIdentity.email}`} className="font-semibold text-pink-strong underline underline-offset-2">
      {legalIdentity.email}
    </a>
  );
}

export function Phone() {
  return (
    <a href={`tel:${legalIdentity.phoneHref}`} className="font-semibold text-pink-strong underline underline-offset-2">
      {legalIdentity.phone}
    </a>
  );
}

export function Internal({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-pink-strong underline underline-offset-2">
      {children}
    </Link>
  );
}

export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-pink-strong underline underline-offset-2">
      {children}
    </a>
  );
}

/** Simple two-column table (retention periods, cookies). */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-b-2 border-secondary px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="align-top">
              {row.map((cell, j) => (
                <td key={j} className="border-b border-secondary/40 px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
