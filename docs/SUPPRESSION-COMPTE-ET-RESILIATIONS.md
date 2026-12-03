# Suppression de compte et résiliations Mail Club : procédures admin

> Document interne (équipe DOURYA). État du code au 3 décembre 2026.
> Rien n'est automatique pour la suppression de compte : chaque étape ci-dessous se fait à la main, dans l'ordre.
> Les durées marquées **[à fixer]** dépendent des décisions de conservation de DOURYA (voir `docs/CONFIDENTIALITE.md`, section 5).

---

## 1. Suppression d'un compte client

### Déclencheurs

- Demande depuis *Mon compte → Mes données → Supprimer mon compte* : elle crée un document `dataRequests` (`type: "deletion"`, `status: "pending"`) et apparaît sur la page d'accueil de l'admin.
- Demande par e-mail à contact@dourya.fr : vérifier que l'e-mail d'envoi est bien celui du compte. En cas de doute, répondre depuis contact@dourya.fr à l'adresse du compte pour confirmation.

**Délai légal : un mois** à compter de la demande (art. 12.3 RGPD), prolongeable de deux mois si nécessaire, en prévenant la personne.

### Étape 0 : vérifier ce qui est en cours

Dans l'admin et la console Firebase, pour l'`uid` concerné :

- commande Boutique **payée et pas encore expédiée** ou **rétractation en cours** → finir le traitement d'abord (expédier ou rembourser), puis supprimer ;
- abonnement Mail Club actif (`subscriptions` où `uid` = l'uid, statut `active`, `trialing` ou `past_due`) → étape 1 ;
- pack payé non envoyé (`mailClubDeliveries`, statut « à envoyer ») → décider : l'envoyer avant suppression, ou le rembourser (à noter dans la réponse au client).

### Étape 1 : arrêter l'abonnement Mail Club chez Stripe (avant tout le reste)

Sinon Stripe continuerait à prélever un client qui n'a plus de compte.

1. Dashboard Stripe (**mode Live**, ou Test pour une donnée de test) → *Clients* → rechercher l'e-mail → l'abonnement.
2. **Annuler l'abonnement** → choisir **« Immédiatement »** (pas « à la fin de la période » : le compte va disparaître).
3. Remboursement de la période en cours non servie : au choix de DOURYA, à indiquer au client. Si le pack de la période a déjà été envoyé, pas de remboursement attendu.
4. Le webhook met à jour `subscriptions/{id}` (statut `canceled`). Vérifier dans Firestore que le statut a bien changé avant de passer à la suite.

### Étape 2 : Firebase Authentication

Console Firebase → *Authentication* → rechercher l'e-mail → **Supprimer l'utilisateur**.
La session en cours (cookie `__Host-dourya_session`) devient inutilisable : le serveur revérifie le compte.

### Étape 3 : Firestore, données du compte (à supprimer)

| Emplacement | Action |
| --- | --- |
| `users/{uid}/addresses/*` | Supprimer tous les documents |
| `users/{uid}/cart/*` | Supprimer le document `current` (panier du compte) |
| `users/{uid}` | Supprimer le document (profil, consentement newsletter) |
| `subscriptions/{id}` où `uid` = l'uid | Supprimer, ou garder anonymisé (retirer `shipping`, `email`) si la durée de conservation « abonnement » n'est pas écoulée **[à fixer]** |
| `mailClubAddresses/*` où `uid` = l'uid | Supprimer (adresses validées sur dourya.fr avant le paiement, y compris celles d'un paiement abandonné) |
| `mailClubDeliveries/*` de cet abonnement | Retirer `shipping` (adresse). Garder montant, date et référence de facture si elles servent de justificatif comptable (10 ans) |

Dans la console Firestore, supprimer un document ne supprime **pas** ses sous-collections : supprimer d'abord `addresses` et `cart`.

### Étape 4 : Firestore, données à garder pour une obligation légale

| Emplacement | Action |
| --- | --- |
| `orders/*` où `customerUid` = l'uid | **Garder** (pièces comptables, 10 ans). Option recommandée : remplacer `customerUid` par `null` pour détacher la commande du compte supprimé. Nom et adresse de livraison : à garder si la commande sert de justificatif, sinon anonymiser une fois la durée « commandes » écoulée **[à fixer]** |
| `withdrawals/*` de ce client | Garder pendant la durée de preuve **[à fixer]**, puis supprimer |
| `dataRequests/*` de cet uid | Garder la demande en cours (preuve de traitement) et la marquer **traitée** depuis l'admin. Supprimer les anciennes après **[à fixer]** |

### Étape 5 : e-mails

- `emailLog` : ne contient qu'une empreinte de l'adresse et l'`uid`. Supprimé automatiquement à 90 jours (si la politique TTL est activée). Rien à faire.
- `emailSuppressions/{sha256}` : **garder**. C'est ce qui garantit qu'aucun e-mail marketing ne repartira vers cette adresse. Ce n'est qu'une empreinte.
- Resend : les journaux d'envoi du prestataire suivent sa propre durée. Rien à faire, sauf demande explicite.

### Étape 6 : Stripe, fiche client

- Les paiements, factures et litiges restent chez Stripe (obligation légale de Stripe et de DOURYA).
- Fiche client de l'abonnement (*Clients* → le client) : une fois l'abonnement annulé, **supprimer le client** dans le Dashboard retire l'adresse et l'e-mail de la fiche ; les paiements passés restent consultables.
- Commandes Boutique : Stripe Checkout n'a pas créé de fiche client durable dans la plupart des cas. Rien à faire.

### Étape 7 : confirmer

1. Marquer la demande **traitée** dans l'admin (accueil admin → demandes).
2. Répondre au client depuis contact@dourya.fr : compte supprimé, abonnement arrêté le cas échéant, données gardées pour obligation légale (pièces comptables) et durée.

### Données de test

Pour un compte de test (`subscriptions` en mode test), même procédure dans le Dashboard Stripe en **mode Test**.

---

## 2. Résiliation du Mail Club

### Cas normal : résiliation à la fin de la période (parcours client, rien à faire)

- Le client clique **Résilier** dans *Mon compte → Abonnement*.
- Le serveur demande à Stripe `cancel_at_period_end=true` : aucun nouveau prélèvement, la période payée reste due et son pack est envoyé.
- Le client reçoit l'e-mail « résiliation confirmée » avec la date de fin.
- À la date de fin, Stripe passe l'abonnement en `canceled` et le webhook met Firestore à jour.

**C'est le parcours standard.** En cas de demande par e-mail (« je veux arrêter »), faire la même chose : Dashboard Stripe → abonnement → *Annuler* → **« À la fin de la période en cours »**. Le webhook déclenche le même e-mail de confirmation.

### Cas particulier 1 : rétractation dans les 14 jours (automatique)

- Le client passe par [la rétractation en ligne](/retractation).
- Le serveur enregistre la demande (`withdrawals`, `kind: "mail_club"`), **arrête immédiatement** l'abonnement chez Stripe (`DELETE /subscriptions/{id}`) et envoie l'accusé de réception.
- L'admin *Rétractations* affiche « abonnement arrêté chez Stripe ». S'il affiche « arrêt chez Stripe à vérifier », l'arrêt a échoué : l'annuler **immédiatement** à la main dans le Dashboard.
- **Remboursement : manuel**, dans les 14 jours (CGV art. 7), depuis le Dashboard Stripe (*Paiements* → le paiement → *Rembourser*). Si un pack a déjà été reçu, son retour suit les règles de la rétractation.

### Cas particulier 2 : annulation immédiate décidée par DOURYA

Exemples : suppression de compte (section 1), adresse hors France métropolitaine impossible à corriger (alerte rose dans l'admin Mail Club), fraude, arrêt du service.

1. Dashboard Stripe → abonnement → *Annuler* → **« Immédiatement »**.
2. **Aucun e-mail n'est envoyé automatiquement** : l'e-mail de résiliation n'existe que pour la résiliation à la fin de la période. Écrire au client depuis contact@dourya.fr.
3. Rembourser à la main la part de période non servie si le pack ne sera pas envoyé (*Paiements* → *Rembourser*, total ou partiel).
4. Si un pack de la période figure « à envoyer » dans l'admin Mail Club : décider de l'envoyer ou non, et le marquer en conséquence.
5. Vérifier que `subscriptions/{id}` est passé en `canceled` (webhook).

### Ne jamais faire

- Supprimer à la main un document `subscriptions` d'un abonnement encore actif chez Stripe : le prochain événement Stripe le recréerait, et le client continuerait d'être prélevé.
- Modifier le prix ou le produit d'un abonnement depuis le Dashboard : le prix vient du code (`mailClubConfig.priceCents`).
