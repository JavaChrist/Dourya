# Politique de confidentialité DOURYA

> **Statut : texte validé par DOURYA le 3 décembre 2026, publié avec la PR d'ouverture.**
> Le texte publié vit dans le code : `src/app/infos/confidentialite/page.tsx` (page https://dourya.fr/infos/confidentialite). L'identité du vendeur (adresse, téléphone, SIREN, version) est dans `src/config/legal.ts`.
> Toute modification se fait dans la page, puis la date `legalIdentity.version` est mise à jour.

## Notes techniques (pour l'équipe, à ne pas publier)

- Collections Firestore : `users` (profil, `consents.newsletter`), `users/{uid}/addresses`, `users/{uid}/cart` (panier du compte), `orders` (+ `events`), `checkoutAttempts`, `dataRequests`, `withdrawals`, `subscriptions`, `mailClubAddresses`, `mailClubDeliveries`, `mailClubPacks`, `emailLog`, `emailSuppressions`, `emailTemplates`, `inventory`, `settings`, `rateLimits`.
- TTL : `emailLog` (90 j) et `rateLimits` portent `expiresAt`. La purge n'a lieu que si la politique TTL Firestore est activée sur ces deux groupes (voir `docs/ARCHITECTURE.md`). **Non activée au 3 décembre 2026** (`firebase firestore:indexes` ne montre aucune politique TTL) : à activer avant la mise en ligne, sinon la mention « suppression automatique » de la page est fausse.
- Mail Club : adresse saisie sur dourya.fr et vérifiée par le serveur (France métropolitaine, Corse comprise) avant la création de la session Stripe, enregistrée dans `mailClubAddresses/{customerId}` (serveur seul) et transmise au client Stripe. Elle est copiée dans `subscriptions/{id}.shipping` puis figée dans `mailClubDeliveries/{invoiceId}.shipping` au paiement. Si Stripe renvoie une autre adresse, l'adresse validée est gardée et l'écart est signalé dans l'admin Mail Club (`stripe_changed`). Les abonnements antérieurs dont l'adresse est hors zone restent signalés (`outside_zone`).
- `checkoutAttempts` : tentatives de paiement Boutique, avec expiration Stripe. Pas de purge automatique : à décider.
- Suppression de compte : manuelle, voir `docs/SUPPRESSION-COMPTE-ET-RESILIATIONS.md`.
