# Politique de confidentialité DOURYA — section Mail Club (projet)

> **Statut : projet à valider par DOURYA, non publié.**
> La page https://dourya.fr/infos/confidentialite n'affiche pour l'instant qu'un texte d'attente (« Contenu à venir »). Les CGV (art. 9) et la page « Mes données » renvoient pourtant vers elle.
> Ce texte décrit **uniquement les traitements que le code effectue réellement** pour le Dopamine Mail Club, à la date du lot final 1 (décembre 2026).
> Les passages entre crochets sont des choix ou des durées que DOURYA doit fixer. Ils ne se déduisent pas du code.
> Une fois validé, ce texte s'ajoute au reste de la politique (compte, commandes Boutique, newsletter, rétractation) et la page est publiée dans un lot séparé.

---

## Dopamine Mail Club : vos données d'abonnement et votre adresse de livraison

### Responsable du traitement

DOURYA, nom commercial de Lizzie Grohens, entrepreneure individuelle, 5, rue Maurice Fonvieille, 31120 Portet-sur-Garonne. Contact : **contact@dourya.fr**.

### Données collectées

Lorsque vous souscrivez au Mail Club depuis votre compte DOURYA :

- **Votre adresse de livraison** (nom du destinataire, adresse, code postal, ville, pays). Vous la saisissez sur la page de paiement sécurisée de notre prestataire Stripe. Seule une adresse en France métropolitaine est proposée.
- **Votre adresse e-mail**, celle de votre compte DOURYA. Elle est transmise à Stripe pour l'abonnement et sert à vous envoyer les e-mails liés à l'abonnement.
- **Les informations de l'abonnement** : statut (actif, résilié, impayé…), prix, date de fin de la période en cours, résiliation demandée ou non, identifiants techniques Stripe de l'abonnement et du client.
- **Un enregistrement par pack payé** : référence de la facture, montant payé, date de paiement, adresse de livraison du pack, statut d'envoi (à envoyer / envoyé) et date d'envoi.

Vos données bancaires sont saisies et conservées **uniquement par Stripe**. DOURYA ne les reçoit pas et ne les conserve pas.

### Finalités et bases légales

| Finalité | Base légale |
| --- | --- |
| Gérer l'abonnement : souscription, prélèvement mensuel, résiliation, rétractation | Exécution du contrat (art. 6.1.b RGPD) |
| Préparer et expédier chaque pack mensuel à votre adresse | Exécution du contrat |
| Vous envoyer les e-mails de service : bienvenue, confirmation de résiliation avec la date de fin, accusé de réception d'une rétractation | Exécution du contrat |
| Conserver les justificatifs de paiement | Obligation légale (comptabilité) |

L'adresse de livraison du Mail Club **ne sert qu'à l'expédition des packs**. Elle n'est utilisée ni pour de la prospection ni pour la newsletter. La newsletter dépend d'un consentement séparé, géré dans votre compte.

### Qui accède à vos données

- **DOURYA**, à travers l'espace d'administration réservé, pour préparer et expédier les packs.
- **Stripe Payments Europe Ltd** (Irlande) : paiement et gestion de l'abonnement. Stripe conserve votre adresse de livraison et votre e-mail sur la fiche client de l'abonnement.
- **Google Firebase** : hébergement de la base de données (région europe-west9, Paris) et des comptes clients.
- **Resend** : envoi des e-mails de service.
- **Vercel** : hébergement du site.
- **La Poste** : l'adresse figure sur l'enveloppe de chaque pack.

[À compléter par DOURYA : transferts hors UE éventuels, au moins pour Resend et Vercel, et les garanties retenues (clauses contractuelles types, Data Privacy Framework).]

### Durées de conservation

- Abonnement et packs : pendant toute la durée de l'abonnement, puis [durée à fixer par DOURYA, par exemple 3 ans après la fin de l'abonnement, au titre de la gestion des réclamations].
- Justificatifs de paiement et de facturation : 10 ans (article L. 123-22 du Code de commerce).
- Après une demande de suppression de compte, l'adresse de livraison et les informations non requises par une obligation légale sont supprimées [délai à préciser]. La demande est aujourd'hui traitée manuellement par DOURYA.

### Vos droits

Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité.

- **Accès et portabilité** : depuis *Mon compte → Mes données → Exporter mes données*. Le fichier comprend votre abonnement Mail Club et vos packs, avec l'adresse de livraison de chacun.
- **Effacement** : depuis *Mon compte → Mes données → Supprimer mon compte*, ou par e-mail à contact@dourya.fr.
- **Changement d'adresse de livraison** : écrivez à contact@dourya.fr avant la préparation du pack suivant. [À confirmer par DOURYA : procédure de mise à jour de l'adresse côté Stripe.]

Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr).

---

## Notes techniques (pour l'équipe, à ne pas publier)

- Adresse : collectée par Stripe Checkout (`shipping_address_collection`, FR seulement), relue à chaque événement Stripe depuis `customer.shipping` et copiée dans `subscriptions/{id}.shipping`. Au paiement de chaque facture, elle est figée dans `mailClubDeliveries/{invoiceId}.shipping`.
- Si l'abonné change d'adresse chez Stripe, l'abonnement est mis à jour au prochain événement. Les packs déjà enregistrés gardent l'adresse du moment du paiement.
- L'export RGPD (`/mon-compte/export`) inclut `mailClub.subscriptions` et `mailClub.packs` depuis le lot final 1. Avant, il les omettait.
- La suppression de compte est manuelle. Il n'existe pas de purge automatique des collections `subscriptions` et `mailClubDeliveries`, ni de la fiche client Stripe : l'admin doit le faire à la main.
