import type { Metadata } from "next";
import { External, H2, Internal, LegalArticle, List, Mail, Phone } from "@/components/legal/LegalText";
import { legalIdentity as id } from "@/config/legal";
import { socialLinks } from "@/config/site";

/** Contact details only: there is no contact form. Source text: docs/CONTACT.md. */
export const metadata: Metadata = {
  title: "Contact",
  alternates: { canonical: "/infos/contact" },
};

export default function ContactPage() {
  return (
    <LegalArticle title="Contact">
      <H2 id="ecrire">Nous écrire</H2>
      <List>
        <li>
          E-mail : <Mail />
        </li>
        <li>Délai de réponse : {id.responseDelay}</li>
        <li>
          Téléphone : <Phone /> ({id.phoneHours})
        </li>
      </List>

      <H2 id="courrier">Courrier</H2>
      <p>
        {id.tradeName} — {id.owner}
        <br />
        {id.street}
        <br />
        {id.city}
      </p>

      <H2 id="avant">Avant d’écrire</H2>
      <List>
        <li>
          Suivre une commande : <Internal href="/mon-compte/commandes">Mon compte → Mes commandes</Internal>.
        </li>
        <li>
          Se rétracter : la <Internal href="/retractation">rétractation en ligne</Internal>.
        </li>
        <li>
          Résilier le Mail Club : <Internal href="/mon-compte/abonnement">Mon compte → Abonnement</Internal>.
        </li>
        <li>
          Vos données (export, suppression) : <Internal href="/mon-compte/donnees">Mon compte → Mes données</Internal>.
        </li>
        <li>
          Livraison et retours : <Internal href="/infos/livraison-retours">page dédiée</Internal>.
        </li>
      </List>

      {socialLinks.length > 0 && (
        <>
          <H2 id="reseaux">Réseaux sociaux</H2>
          <List>
            {socialLinks.map((s) => (
              <li key={s.href}>
                <External href={s.href}>{s.label}</External>
              </li>
            ))}
          </List>
        </>
      )}
    </LegalArticle>
  );
}
