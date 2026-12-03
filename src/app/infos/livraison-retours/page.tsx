import type { Metadata } from "next";
import { H2, Internal, LegalArticle, List, Mail } from "@/components/legal/LegalText";
import { legalIdentity as id } from "@/config/legal";

/**
 * Plain-language summary of CGV art. 5 to 8. The CGV prevail: keep both in step.
 * Source text: docs/LIVRAISON-RETOURS.md.
 */
export const metadata: Metadata = {
  title: "Livraison et retours",
  alternates: { canonical: "/infos/livraison-retours" },
};

export default function LivraisonRetoursPage() {
  return (
    <LegalArticle title="Livraison et retours" version={id.version}>
      <p>
        Cette page résume les <Internal href="/infos/cgv">conditions générales de vente</Internal>, qui font foi.
      </p>

      <H2 id="zone">Où livrons-nous ?</H2>
      <p>
        En <strong>France métropolitaine uniquement, Corse comprise</strong>. Les adresses en outre-mer (codes postaux
        97 et 98) et à Monaco ne sont pas acceptées, ni pour la Boutique ni pour le Mail Club.
      </p>

      <H2 id="boutique">Boutique</H2>
      <List>
        <li>Transporteur : La Poste.</li>
        <li>
          Délai d’expédition : sous deux jours ouvrés après la confirmation du paiement. Pour un article sur mesure, le
          délai de fabrication est indiqué avant la commande.
        </li>
        <li>
          Frais de livraison : un tarif forfaitaire unique par commande, quel que soit le nombre d’articles, affiché
          dans le panier avant la validation de la commande. Il n’y a pas de seuil de livraison offerte.
        </li>
        <li>Délai d’acheminement indicatif : deux à trois jours ouvrables après l’expédition.</li>
      </List>

      <H2 id="mail-club">Dopamine Mail Club</H2>
      <List>
        <li>Livraison comprise dans le prix de 11,95 € par mois.</li>
        <li>
          L’adresse de livraison est saisie sur dourya.fr lors de la souscription et vérifiée avant le paiement (France
          métropolitaine, Corse comprise).
        </li>
        <li>
          Les commandes réglées du 16 du mois précédent au 15 du mois en cours inclus (23 h 59, heure de Paris)
          correspondent au pack du mois en cours.
        </li>
        <li>
          Les expéditions commencent le 1ᵉʳ du mois du pack. Les dernières commandes de la période partent au plus tard
          cinq jours ouvrés après le 15.
        </li>
        <li>Délai indicatif d’acheminement en Lettre verte : trois jours ouvrables après l’expédition.</li>
      </List>

      <H2 id="retard">Retard de livraison</H2>
      <p>
        Si le délai annoncé est dépassé, vous pouvez demander par écrit à {id.tradeName} de livrer dans un délai
        supplémentaire raisonnable. Sans livraison dans ce délai, vous pouvez résoudre le contrat (article L. 216-6 du
        Code de la consommation).
      </p>

      <H2 id="colis">Colis abîmé ou article manquant</H2>
      <p>
        Signalez-le à <Mail /> à réception, avec une photo si possible. Ce signalement ne limite pas vos droits légaux.
      </p>

      <H2 id="retractation">Rétractation et retours</H2>
      <List>
        <li>
          Vous disposez de <strong>14 jours</strong> à compter de la réception (du dernier article si la commande arrive
          en plusieurs fois ; du premier pack pour le Mail Club) pour vous rétracter, sans motif.
        </li>
        <li>
          Comment : la <Internal href="/retractation">rétractation en ligne</Internal>, le formulaire type en annexe des{" "}
          <Internal href="/infos/cgv">CGV</Internal>, ou un message clair à <Mail />.
        </li>
        <li>
          Renvoyez les articles au plus tard 14 jours après votre décision, à :{" "}
          <strong>
            {id.owner}, {id.tradeName}, {id.street}, {id.city}
          </strong>
          .
        </li>
        <li>Les frais de retour sont à votre charge.</li>
        <li>
          Remboursement sous 14 jours après votre rétractation, frais de livraison standard compris, avec le moyen de
          paiement utilisé. {id.tradeName} peut attendre la réception du retour ou la preuve de son envoi.
        </li>
        <li>
          Exceptions : les articles sur mesure ou personnalisés à votre demande (headbands sur mesure, vêtements
          personnalisés) ne peuvent pas faire l’objet d’une rétractation. Les garanties légales s’appliquent toujours.
        </li>
      </List>

      <H2 id="garanties">Garanties</H2>
      <p>
        Garantie légale de conformité (2 ans) et garantie des vices cachés : voir les{" "}
        <Internal href="/infos/cgv">CGV</Internal>.
      </p>

      <H2 id="resilier">Résilier le Mail Club</H2>
      <p>
        Depuis <Internal href="/mon-compte/abonnement">Mon compte → Abonnement</Internal>. La résiliation prend effet à
        la fin de la période déjà payée : le pack correspondant est envoyé, aucun nouveau prélèvement n’a lieu.
      </p>
    </LegalArticle>
  );
}
