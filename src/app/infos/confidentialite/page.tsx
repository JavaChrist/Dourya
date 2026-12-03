import type { Metadata } from "next";
import { External, H2, H3, Internal, LegalArticle, List, Mail, Table } from "@/components/legal/LegalText";
import { formattedSiren, legalAddress, legalIdentity as id } from "@/config/legal";

/**
 * Privacy policy. Describes only what the code really does; any new tracker,
 * provider or collection must be added here first. Source text: docs/CONFIDENTIALITE.md.
 */
export const metadata: Metadata = {
  title: "Politique de confidentialité",
  alternates: { canonical: "/infos/confidentialite" },
};

const code = "rounded bg-secondary/30 px-1 text-sm";

export default function ConfidentialitePage() {
  const siren = formattedSiren();
  return (
    <LegalArticle title="Politique de confidentialité" version={id.version}>
      <H2 id="responsable">1. Qui est responsable de vos données</H2>
      <p>
        {id.tradeName}, nom commercial de {id.owner}, {id.status}, {legalAddress}. SIREN :{" "}
        {siren ?? "en cours d’attribution"}.
      </p>
      <p>
        Contact pour toute question sur vos données : <Mail />.
      </p>

      <H2 id="donnees">2. Les données que nous traitons, et pourquoi</H2>

      <H3>2.1 Votre compte client</H3>
      <List>
        <li>
          Données : adresse e-mail, nom affiché (facultatif), mot de passe (conservé sous forme chiffrée par Google
          Firebase Authentication, jamais lisible par {id.tradeName}). Si vous vous connectez avec Google : votre
          adresse e-mail et votre nom, transmis par Google ; {id.tradeName} ne reçoit pas votre mot de passe Google.
        </li>
        <li>Adresses de livraison enregistrées dans votre carnet d’adresses.</li>
        <li>Finalité : créer et gérer votre compte, retrouver vos commandes, préremplir vos adresses.</li>
        <li>Base légale : exécution du contrat (art. 6.1.b RGPD).</li>
      </List>

      <H3>2.2 Vos commandes Boutique</H3>
      <List>
        <li>
          Données : nom et adresse de livraison, e-mail, articles commandés, montants, statut de paiement et
          d’expédition, référence du paiement Stripe, historique de la commande.
        </li>
        <li>
          Finalité : traiter, expédier et suivre la commande, gérer le service après-vente, la garantie et la
          rétractation.
        </li>
        <li>Base légale : exécution du contrat ; obligation légale pour les pièces comptables.</li>
        <li>Une commande peut être passée sans compte : seules les données nécessaires à la commande sont alors gardées.</li>
      </List>

      <H3>2.3 Le paiement</H3>
      <p>
        Vos données bancaires sont saisies sur la page sécurisée de <strong>Stripe</strong> et conservées uniquement
        par Stripe. {id.tradeName} ne les reçoit jamais et ne garde que la référence du paiement et son statut.
      </p>

      <H3>2.4 Le Dopamine Mail Club (abonnement)</H3>
      <List>
        <li>
          Votre adresse de livraison, saisie sur dourya.fr lors de la souscription et vérifiée avant le paiement (seule
          une adresse en France métropolitaine, Corse comprise, est acceptée), enregistrée par {id.tradeName} puis
          transmise à Stripe pour l’abonnement.
        </li>
        <li>Votre adresse e-mail de compte, transmise à Stripe pour l’abonnement.</li>
        <li>
          Les informations de l’abonnement : statut (actif, résilié, impayé…), prix, date de fin de la période en cours,
          résiliation demandée ou non, identifiants techniques Stripe.
        </li>
        <li>
          Un enregistrement par pack payé : référence de facture, montant, date de paiement, adresse de livraison du
          pack, statut et date d’envoi.
        </li>
      </List>
      <Table
        head={["Finalité", "Base légale"]}
        rows={[
          ["Gérer l’abonnement : souscription, prélèvement mensuel, résiliation, rétractation", "Exécution du contrat"],
          ["Préparer et expédier chaque pack mensuel", "Exécution du contrat"],
          [
            "E-mails de service : bienvenue, confirmation de résiliation avec la date de fin, accusé de réception d’une rétractation",
            "Exécution du contrat",
          ],
          ["Conserver les justificatifs de paiement", "Obligation légale (comptabilité)"],
        ]}
      />
      <p>
        L’adresse de livraison du Mail Club ne sert qu’à l’expédition des packs. Elle n’est utilisée ni pour la
        prospection ni pour la newsletter.
      </p>

      <H3>2.5 La rétractation</H3>
      <List>
        <li>Données : e-mail, commande ou abonnement concerné, date de la demande, suivi du traitement.</li>
        <li>Finalité : traiter votre droit de rétractation et en garder la preuve.</li>
        <li>Base légale : obligation légale (Code de la consommation) et exécution du contrat.</li>
      </List>

      <H3>2.6 La newsletter</H3>
      <List>
        <li>
          Données : votre adresse e-mail et votre choix (inscrit ou non), avec sa date et l’endroit où vous l’avez
          exprimé.
        </li>
        <li>Finalité : vous envoyer des nouvelles de {id.tradeName}.</li>
        <li>
          Base légale : votre consentement (art. 6.1.a RGPD). Il est séparé de la commande et de l’abonnement, et vous
          pouvez le retirer à tout moment depuis votre compte ou le lien de désinscription présent dans chaque e-mail.
        </li>
        <li>
          Après une désinscription, une empreinte non réversible de votre adresse est gardée dans une liste d’exclusion,
          uniquement pour ne plus vous écrire. Elle sert aussi pour les adresses en erreur ou ayant signalé un message
          comme indésirable.
        </li>
      </List>

      <H3>2.7 Les e-mails de service</H3>
      <p>
        Pour chaque e-mail envoyé (confirmation de commande, réinitialisation du mot de passe, Mail Club…),{" "}
        {id.tradeName} garde un journal technique : type d’e-mail, statut d’envoi, identifiant chez le prestataire et une
        empreinte non réversible de l’adresse. Ni l’adresse en clair, ni le contenu, ni les liens ou codes. Ce journal
        est supprimé automatiquement après 90 jours. Base légale : intérêt légitime (vérifier que les e-mails importants
        sont bien partis et traiter les erreurs).
      </p>

      <H3>2.8 Vos demandes sur vos données</H3>
      <p>
        Les demandes d’export ou de suppression faites depuis « Mes données » sont enregistrées (e-mail, type, date,
        statut) pour être traitées et pour en garder la trace. Base légale : obligation légale (répondre aux demandes
        RGPD).
      </p>

      <H3>2.9 La sécurité du site</H3>
      <p>
        Pour limiter les abus (essais répétés de connexion, envois massifs de formulaires), le site compte les requêtes
        par empreinte non réversible de l’adresse IP, sur de courtes fenêtres de temps. Ces compteurs portent une date
        d’expiration et sont supprimés automatiquement. Base légale : intérêt légitime (sécurité du service).
      </p>

      <H2 id="cookies">3. Cookies et stockage dans votre navigateur</H2>
      <p>
        {id.tradeName} n’utilise aucun cookie publicitaire ni outil de mesure d’audience. Aucun bandeau de consentement
        n’est donc requis.
      </p>
      <Table
        head={["Nom", "Type", "Usage", "Durée"]}
        rows={[
          [
            <code key="n" className={code}>__Host-dourya_session</code>,
            "Cookie strictement nécessaire",
            "Vous garder connecté(e) à votre compte",
            "5 jours",
          ],
          [
            <code key="n" className={code}>dourya-cart-guest-v1</code>,
            "Stockage local du navigateur",
            "Garder le panier d’un visiteur non connecté (identifiants des articles, quantités et textes de personnalisation)",
            "Jusqu’à ce que vous vidiez le panier ou les données du navigateur, ou jusqu’à votre connexion : le panier est alors ajouté à celui de votre compte puis retiré du navigateur",
          ],
          [
            <code key="n" className={code}>dourya:admin-email</code>,
            "Stockage local du navigateur",
            "Espace d’administration seulement : retenir l’e-mail de connexion de l’équipe",
            "Jusqu’à suppression",
          ],
        ]}
      />
      <p>
        Quand vous êtes connecté(e), votre panier est enregistré avec votre compte (identifiants des articles, quantités
        et textes de personnalisation) pour être retrouvé sur tous vos appareils. Il est supprimé avec votre compte.
      </p>
      <p>
        La connexion avec Google ouvre une fenêtre Google, soumise à la politique de confidentialité de Google.
      </p>

      <H2 id="destinataires">4. Qui reçoit vos données</H2>
      <List>
        <li>{id.tradeName}, via l’espace d’administration réservé.</li>
        <li>
          Stripe Payments Europe Ltd (Irlande) : paiement des commandes et gestion de l’abonnement Mail Club.
        </li>
        <li>
          Google Firebase (Google Ireland Limited) : comptes clients, base de données et fichiers, hébergés en France
          (région Paris).
        </li>
        <li>Vercel Inc. (États-Unis) : hébergement du site.</li>
        <li>Resend (États-Unis) : envoi des e-mails.</li>
        <li>La Poste : nom et adresse figurant sur le colis.</li>
      </List>
      <p>{id.tradeName} ne vend ni ne loue vos données.</p>

      <H3>Transferts hors de l’Union européenne</H3>
      <p>
        Vercel et Resend sont établis aux États-Unis. Les transferts vers ces prestataires sont encadrés par leur
        certification au Data Privacy Framework UE–États-Unis et, pour Resend, également par les clauses contractuelles
        types de la Commission européenne. Stripe et Google peuvent faire appel à des sous-traitants situés hors de
        l’Union européenne ; ces transferts sont encadrés par les clauses contractuelles types de la Commission
        européenne et le Data Privacy Framework.
      </p>

      <H2 id="durees">5. Combien de temps nous gardons vos données</H2>
      <Table
        head={["Données", "Durée"]}
        rows={[
          [
            "Compte client et carnet d’adresses",
            "Tant que le compte existe ; suppression après 3 ans d’inactivité",
          ],
          ["Commandes (données client)", "5 ans après la commande"],
          ["Pièces comptables (factures, paiements)", "10 ans (article L. 123-22 du Code de commerce)"],
          ["Abonnement Mail Club et packs", "Durée de l’abonnement, puis 3 ans après sa fin"],
          ["Demandes de rétractation", "5 ans"],
          ["Consentement newsletter", "Tant que vous êtes inscrit(e), puis 3 ans après la désinscription (preuve)"],
          [
            "Liste d’exclusion e-mail (empreinte)",
            "Tant que nécessaire pour respecter votre opposition",
          ],
          ["Journal des e-mails", "90 jours, suppression automatique"],
          ["Compteurs de sécurité", "Quelques minutes à quelques heures, suppression automatique"],
          ["Demandes d’export ou de suppression", "1 an après le traitement"],
        ]}
      />
      <p>Les sauvegardes et les journaux de nos prestataires suivent leurs propres durées.</p>

      <H2 id="droits">6. Vos droits</H2>
      <p>
        Vous disposez des droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité,
        ainsi que du droit de définir des directives sur le sort de vos données après votre décès.
      </p>
      <List>
        <li>
          Rectification : depuis <Internal href="/mon-compte">Mon compte</Internal> (nom, adresses).
        </li>
        <li>
          Accès et portabilité : <Internal href="/mon-compte/donnees">Mon compte → Mes données</Internal> → Exporter
          mes données. Le fichier comprend votre profil, vos adresses, votre panier, vos commandes, vos demandes et, le
          cas échéant, votre abonnement Mail Club, vos packs et les adresses de livraison saisies pour le Mail Club.
        </li>
        <li>
          Effacement : <Internal href="/mon-compte/donnees">Mon compte → Mes données</Internal> → Supprimer mon
          compte, ou par e-mail à <Mail />. La demande est traitée dans un délai d’un mois au plus. Les données que la loi
          impose de garder (pièces comptables) sont conservées pour la durée légale, à l’écart. Un abonnement Mail Club en
          cours est résilié avant la suppression.
        </li>
        <li>Newsletter : retrait du consentement à tout moment depuis votre compte ou le lien de désinscription.</li>
        <li>
          Changement d’adresse Mail Club : écrivez à <Mail /> avant la préparation du pack suivant.
        </li>
        <li>
          Autres demandes : <Mail />. Une preuve d’identité peut être demandée en cas de doute raisonnable.
        </li>
      </List>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la CNIL (
        <External href="https://www.cnil.fr">www.cnil.fr</External>).
      </p>

      <H2 id="securite">7. Sécurité</H2>
      <p>
        Accès chiffré (HTTPS), mots de passe gérés par Firebase Authentication, données sensibles inaccessibles depuis le
        navigateur (règles d’accès côté serveur), aucune donnée bancaire stockée par {id.tradeName}, espace
        d’administration réservé à des comptes autorisés.
      </p>

      <H2 id="mise-a-jour">8. Mise à jour</H2>
      <p>
        {id.tradeName} peut modifier cette politique ; la date de version en tête de page fait foi.
      </p>
    </LegalArticle>
  );
}
