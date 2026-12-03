# Politique de confidentialité DOURYA (projet complet)

> **Statut : projet à valider par DOURYA, non publié.**
> La page https://dourya.fr/infos/confidentialite affiche toujours « Contenu à venir ». Les CGV (art. 9) et la page « Mes données » y renvoient déjà.
> Ce texte décrit **uniquement les traitements que le code effectue réellement** au 3 décembre 2026. Il reprend et remplace `CONFIDENTIALITE-MAIL-CLUB.md`.
> Les crochets sont des décisions ou des informations que DOURYA doit fournir. Ils ne se déduisent pas du code. **La page ne sera publiée qu'une fois tous les crochets levés.**

---

## 1. Qui est responsable de vos données

DOURYA, nom commercial de Lizzie Grohens, entrepreneure individuelle, 5, rue Maurice Fonvieille, 31120 Portet-sur-Garonne, France. [À compléter : SIREN.]
Contact pour toute question sur vos données : **contact@dourya.fr**.

## 2. Les données que nous traitons, et pourquoi

### 2.1 Votre compte client

- **Données** : adresse e-mail, nom affiché (facultatif), mot de passe (conservé sous forme chiffrée par Google Firebase Authentication, jamais lisible par DOURYA). Si vous vous connectez avec Google : votre adresse e-mail et votre nom, transmis par Google ; DOURYA ne reçoit pas votre mot de passe Google.
- **Adresses de livraison** enregistrées dans votre carnet d'adresses.
- **Finalité** : créer et gérer votre compte, retrouver vos commandes, préremplir vos adresses.
- **Base légale** : exécution du contrat (art. 6.1.b RGPD).

### 2.2 Vos commandes Boutique

- **Données** : nom et adresse de livraison, e-mail, articles commandés, montants, statut de paiement et d'expédition, référence du paiement Stripe, historique de la commande.
- **Finalité** : traiter, expédier et suivre la commande, gérer le service après-vente, la garantie et la rétractation.
- **Base légale** : exécution du contrat ; obligation légale pour les pièces comptables.
- Une commande peut être passée sans compte : seules les données nécessaires à la commande sont alors gardées.

### 2.3 Le paiement

Vos données bancaires sont saisies sur la page sécurisée de **Stripe** et conservées **uniquement par Stripe**. DOURYA ne les reçoit jamais. DOURYA ne garde que la référence du paiement et son statut.

### 2.4 Le Dopamine Mail Club (abonnement)

- **Données** :
  - votre **adresse de livraison**, saisie sur dourya.fr lors de la souscription et vérifiée avant le paiement (seule une adresse en France métropolitaine, Corse comprise, est acceptée), enregistrée par DOURYA puis transmise à Stripe pour l'abonnement ;
  - votre **adresse e-mail** de compte, transmise à Stripe pour l'abonnement ;
  - les **informations de l'abonnement** : statut (actif, résilié, impayé…), prix, date de fin de la période en cours, résiliation demandée ou non, identifiants techniques Stripe ;
  - **un enregistrement par pack payé** : référence de facture, montant, date de paiement, adresse de livraison du pack, statut d'envoi et date d'envoi.
- **Finalités et bases légales** :

| Finalité | Base légale |
| --- | --- |
| Gérer l'abonnement : souscription, prélèvement mensuel, résiliation, rétractation | Exécution du contrat |
| Préparer et expédier chaque pack mensuel | Exécution du contrat |
| E-mails de service : bienvenue, confirmation de résiliation avec la date de fin, accusé de réception d'une rétractation | Exécution du contrat |
| Conserver les justificatifs de paiement | Obligation légale (comptabilité) |

L'adresse de livraison du Mail Club **ne sert qu'à l'expédition des packs**. Elle n'est utilisée ni pour la prospection ni pour la newsletter.

### 2.5 La rétractation

- **Données** : e-mail, commande ou abonnement concerné, date de la demande, suivi du traitement.
- **Finalité** : traiter votre droit de rétractation et en garder la preuve.
- **Base légale** : obligation légale (Code de la consommation) et exécution du contrat.

### 2.6 La newsletter

- **Données** : votre adresse e-mail et votre choix (inscrit ou non), avec sa date et l'endroit où vous l'avez exprimé.
- **Finalité** : vous envoyer des nouvelles de DOURYA.
- **Base légale** : votre consentement (art. 6.1.a RGPD). Il est séparé de la commande et de l'abonnement, et vous pouvez le retirer à tout moment depuis votre compte ou le lien de désinscription présent dans chaque e-mail.
- Après une désinscription, une empreinte non réversible de votre adresse (hash) est gardée dans une liste d'exclusion, uniquement pour ne plus vous écrire. Elle sert aussi pour les adresses en erreur ou ayant signalé un message comme indésirable.

### 2.7 Les e-mails de service

Pour chaque e-mail envoyé (confirmation de commande, réinitialisation du mot de passe, Mail Club…), DOURYA garde un journal technique : type d'e-mail, statut d'envoi, identifiant chez le prestataire et une empreinte non réversible de l'adresse. **Ni l'adresse en clair, ni le contenu, ni les liens ou codes.** Ce journal est supprimé automatiquement après **90 jours**.
Base légale : intérêt légitime (vérifier que les e-mails importants sont bien partis et traiter les erreurs).

### 2.8 Vos demandes sur vos données

Les demandes d'export ou de suppression faites depuis « Mes données » sont enregistrées (e-mail, type, date, statut) pour être traitées et pour en garder la trace.
Base légale : obligation légale (répondre aux demandes RGPD).

### 2.9 La sécurité du site

Pour limiter les abus (essais répétés de connexion, envois massifs de formulaires), le site compte les requêtes par **empreinte non réversible de l'adresse IP**, sur de courtes fenêtres de temps. Ces compteurs portent une date d'expiration et sont supprimés automatiquement.
Base légale : intérêt légitime (sécurité du service).

## 3. Cookies et stockage dans votre navigateur

DOURYA n'utilise **aucun cookie publicitaire ni outil de mesure d'audience**. Aucun bandeau de consentement n'est donc requis pour ces usages.

| Nom | Type | Usage | Durée |
| --- | --- | --- | --- |
| `__Host-dourya_session` | Cookie strictement nécessaire | Vous garder connecté(e) à votre compte | 5 jours |
| `dourya-cart-guest-v1` | Stockage local du navigateur | Garder le panier d'un visiteur non connecté (identifiants des articles, quantités et textes de personnalisation) | Jusqu'à ce que vous vidiez le panier ou les données du navigateur, ou jusqu'à votre connexion : le panier est alors ajouté à celui de votre compte puis retiré du navigateur |
| `dourya:admin-email` | Stockage local du navigateur | Espace d'administration seulement : retenir l'e-mail de connexion de l'équipe | Jusqu'à suppression |

Quand vous êtes connecté(e), votre panier est enregistré avec votre compte (identifiants des articles, quantités et textes de personnalisation) pour être retrouvé sur tous vos appareils. Il est supprimé avec votre compte.

La connexion avec Google ouvre une fenêtre Google, soumise à la politique de confidentialité de Google.

[À vérifier par DOURYA avant publication : aucun outil d'audience, pixel ou widget tiers ajouté depuis le 3 décembre 2026. Sinon, ce tableau et le consentement sont à revoir.]

## 4. Qui reçoit vos données

- **DOURYA**, via l'espace d'administration réservé.
- **Stripe Payments Europe Ltd** (Irlande) : paiement des commandes et gestion de l'abonnement Mail Club.
- **Google Firebase** (Google Ireland Limited) : comptes clients, base de données et fichiers, hébergés dans la région europe-west9 (Paris).
- **Vercel Inc.** (États-Unis) : hébergement du site.
- **Resend** : envoi des e-mails.
- **La Poste** [ou autre transporteur, à confirmer] : nom et adresse figurant sur le colis.

DOURYA ne vend ni ne loue vos données.

### Transferts hors de l'Union européenne

[À compléter par DOURYA : pour chaque prestataire susceptible de traiter des données hors UE (au minimum Vercel et Resend, et les sous-traitants de Stripe et Google), indiquer le pays et la garantie retenue : clauses contractuelles types de la Commission européenne et/ou certification au Data Privacy Framework UE–États-Unis. À vérifier dans les DPA signés de chaque compte.]

## 5. Combien de temps nous gardons vos données

| Données | Durée |
| --- | --- |
| Compte client et carnet d'adresses | Tant que le compte existe. [À compléter : suppression après X années d'inactivité, ou pas de purge automatique, à décider.] |
| Commandes (données client) | [À compléter, par exemple 3 ans après la dernière commande pour le service client et la garantie] |
| Pièces comptables (factures, paiements) | 10 ans (article L. 123-22 du Code de commerce) |
| Abonnement Mail Club et packs | Durée de l'abonnement, puis [À compléter, par exemple 3 ans après sa fin] |
| Demandes de rétractation | [À compléter : durée de conservation de la preuve, par exemple 5 ans (prescription)] |
| Consentement newsletter | Tant que vous êtes inscrit(e), puis [À compléter : durée de conservation de la preuve du consentement] |
| Liste d'exclusion e-mail (empreinte) | [À compléter : durée de conservation, ou tant que nécessaire pour respecter l'opposition] |
| Journal des e-mails | 90 jours, suppression automatique |
| Compteurs de sécurité | Quelques minutes à quelques heures, suppression automatique |
| Demandes d'export ou de suppression | [À compléter : par exemple 1 an après le traitement] |

Les sauvegardes et les journaux de nos prestataires suivent leurs propres durées.

## 6. Vos droits

Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité, ainsi que du droit de définir des directives sur le sort de vos données après votre décès.

- **Rectification** : depuis *Mon compte* (nom, adresses).
- **Accès et portabilité** : *Mon compte → Mes données → Exporter mes données*. Le fichier comprend votre profil, vos adresses, votre panier, vos commandes, vos demandes et, le cas échéant, votre abonnement Mail Club, vos packs et les adresses de livraison saisies pour le Mail Club.
- **Effacement** : *Mon compte → Mes données → Supprimer mon compte*, ou par e-mail à contact@dourya.fr. La demande est traitée par DOURYA dans un délai d'un mois au plus. Les données que la loi impose de garder (pièces comptables) sont conservées pour la durée légale, à l'écart. Un abonnement Mail Club en cours est résilié avant la suppression.
- **Newsletter** : retrait du consentement à tout moment depuis votre compte ou le lien de désinscription.
- **Changement d'adresse Mail Club** : écrivez à contact@dourya.fr avant la préparation du pack suivant. [À confirmer par DOURYA : procédure de mise à jour de l'adresse côté Stripe.]
- **Autres demandes** : contact@dourya.fr. Une preuve d'identité peut être demandée en cas de doute raisonnable.

Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la **CNIL** (www.cnil.fr).

## 7. Sécurité

Accès chiffré (HTTPS), mots de passe gérés par Firebase Authentication, base de données inaccessible depuis le navigateur pour les données sensibles (règles d'accès côté serveur), aucune donnée bancaire stockée par DOURYA, espace d'administration réservé à des comptes autorisés.

## 8. Mise à jour

Version du [À compléter : date de publication]. DOURYA peut modifier cette politique ; la date en tête de page fait foi.

---

## Notes techniques (pour l'équipe, à ne pas publier)

- Collections Firestore : `users` (profil, `consents.newsletter`), `users/{uid}/addresses`, `users/{uid}/cart` (panier du compte), `orders` (+ `events`), `checkoutAttempts`, `dataRequests`, `withdrawals`, `subscriptions`, `mailClubAddresses`, `mailClubDeliveries`, `mailClubPacks`, `emailLog`, `emailSuppressions`, `emailTemplates`, `inventory`, `settings`, `rateLimits`.
- TTL : `emailLog` (90 j) et `rateLimits` portent `expiresAt`. La purge n'a lieu que si la politique TTL Firestore est activée sur ces deux groupes (voir `docs/ARCHITECTURE.md`). **À vérifier dans la console Firestore avant publication**, sinon la mention « suppression automatique » est fausse.
- Mail Club : adresse saisie sur dourya.fr et vérifiée par le serveur (France métropolitaine, Corse comprise) avant la création de la session Stripe, enregistrée dans `mailClubAddresses/{customerId}` (serveur seul) et transmise au client Stripe. Elle est copiée dans `subscriptions/{id}.shipping` puis figée dans `mailClubDeliveries/{invoiceId}.shipping` au paiement. Si Stripe renvoie une autre adresse, l'adresse validée est gardée et l'écart est signalé dans l'admin Mail Club (`stripe_changed`). Les abonnements antérieurs dont l'adresse est hors zone restent signalés (`outside_zone`).
- `checkoutAttempts` : tentatives de paiement Boutique, avec expiration Stripe. Pas de purge automatique : [à décider].
- Suppression de compte : manuelle, voir `docs/SUPPRESSION-COMPTE-ET-RESILIATIONS.md`.
