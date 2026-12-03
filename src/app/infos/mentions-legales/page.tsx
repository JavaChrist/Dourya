import type { Metadata } from "next";
import { External, H2, Internal, LegalArticle, List, Mail, Phone } from "@/components/legal/LegalText";
import { formattedSiren, legalAddress, legalIdentity as id } from "@/config/legal";

/** Legal notice (LCEN art. 6 III, Code de la consommation L. 111-1). Source text: docs/MENTIONS-LEGALES.md. */
export const metadata: Metadata = {
  title: "Mentions légales",
  alternates: { canonical: "/infos/mentions-legales" },
};

export default function MentionsLegalesPage() {
  const siren = formattedSiren();
  return (
    <LegalArticle title="Mentions légales" version={id.version}>
      <H2 id="editeur">Éditeur du site</H2>
      <p>
        Le site <strong>dourya.fr</strong> est édité par <strong>{id.tradeName}</strong>, nom commercial de{" "}
        <strong>{id.owner}</strong>, {id.status}.
      </p>
      <List>
        <li>Adresse : {legalAddress}</li>
        <li>SIREN : {siren ?? "en cours d’attribution"}</li>
        <li>{id.vatMention}</li>
        <li>
          E-mail : <Mail />
        </li>
        <li>
          Téléphone : <Phone /> ({id.phoneHours})
        </li>
      </List>
      <p>
        <strong>Directrice de la publication</strong> : {id.publicationDirector}.
      </p>

      <H2 id="hebergement">Hébergement</H2>
      <List>
        <li>
          <strong>Site web</strong> : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Téléphone : +1 559 288 7060.{" "}
          <External href="https://vercel.com">vercel.com</External>
        </li>
        <li>
          <strong>Base de données, comptes clients et fichiers</strong> : Google Cloud / Firebase, Google Ireland
          Limited, Gordon House, Barrow Street, Dublin 4, Irlande. Téléphone : +353 1 543 1000. Données stockées en
          France (région Paris).
        </li>
      </List>

      <H2 id="propriete">Propriété intellectuelle</H2>
      <p>
        Les textes, photos, illustrations, logos et la charte graphique de dourya.fr sont la propriété de {id.tradeName}{" "}
        ou de leurs auteurs. Toute reproduction sans autorisation est interdite.
      </p>

      <H2 id="signalement">Signaler un contenu</H2>
      <p>
        Pour signaler un contenu illicite : <Mail />.
      </p>

      <H2 id="donnees">Données personnelles et cookies</H2>
      <p>
        Voir la <Internal href="/infos/confidentialite">politique de confidentialité</Internal>.
      </p>

      <H2 id="mediation">Médiation de la consommation</H2>
      <p>
        Voir l’article dédié des <Internal href="/infos/cgv">conditions générales de vente</Internal> : Médiation
        Consommation Développement (MED CONSO DEV).
      </p>
    </LegalArticle>
  );
}
