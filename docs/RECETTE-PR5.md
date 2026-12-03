# Recette physique PR #5 (parcours client)

> **Statut : à faire, après autorisation de Christian.** Ne pas fusionner la PR #5 ni ouvrir les ventes avant que chaque ligne soit validée.
> Environnement : l'aperçu Vercel existant de la branche `stripe-test`, une fois avancé jusqu'au dernier commit de la PR #5 (simple avance, sans force-push).
> URL : https://dourya-git-stripe-test-javachrist-projects.vercel.app
> Base Firestore `dourya-test`, clé Stripe **test**. Aucun paiement réel n'est possible. Les trois interrupteurs (`checkoutEnabled`, `allowLive`, `mailClub.liveEnabled`) restent à `false`.

## Préparation

- Deux comptes de test, A et B, avec deux adresses e-mail auxquelles on a accès. Sur l'aperçu `stripe-test`, le Mail Club est ouvert à tout compte connecté (clé test, base `dourya-test`). La restriction à un seul compte (`MAIL_CLUB_TEST_UID`) ne vaut que sur dourya.fr.
- Deux appareils pour A, par exemple un PC et un téléphone.
- Un iPhone ou un Mac avec Safari et une carte dans Wallet (Apple Pay), et un téléphone Android ou Chrome avec Google Pay. En mode test, Stripe ne débite pas la carte réelle.
- Cartes de test Stripe :
  - `4242 4242 4242 4242` : paiement accepté ;
  - `4000 0000 0000 0002` : paiement refusé ;
  - `4000 0025 0000 3155` : authentification 3-D Secure.

  Pour chaque carte : n'importe quelle date future, n'importe quel CVC.

Résultat : ✅ conforme, ❌ écart (le décrire), ⏭ non testé.

## 1. Paniers

| # | Vérification | Étapes | Attendu | Résultat |
|---|---|---|---|---|
| 1.1 | Isolation entre comptes | A ajoute deux produits, se déconnecte. B se connecte dans le même navigateur. | Le panier de B ne contient pas les produits de A. Une fois déconnecté, le panier invité est vide. | |
| 1.2 | Synchronisation entre appareils | A ajoute un produit sur le PC, puis ouvre le panier sur le téléphone. | Le produit apparaît sur le téléphone. Une quantité changée sur le téléphone se retrouve sur le PC après rechargement. | |
| 1.3 | Deux onglets | A ouvre le panier dans deux onglets, change la quantité d'un produit dans l'un et ajoute un autre produit dans l'autre. | Après rechargement, les deux modifications sont présentes. Aucune n'efface l'autre. | |
| 1.4 | Fusion à la connexion | En invité, ajouter un produit, puis se connecter en A. | Le produit invité rejoint le panier de A une seule fois. | |

## 2. Commande Boutique

| # | Vérification | Étapes | Attendu | Résultat |
|---|---|---|---|---|
| 2.1 | Achat invité | Sans compte : panier → `/commande` → adresse → paiement par carte `4242`. | La commande est payée sans inscription. La page de retour confirme la commande. | |
| 2.2 | Redirection après connexion | En invité, ouvrir une page qui demande la connexion (Mon compte, Mail Club), puis se connecter. | Retour sur la page demandée (`?next=`), et non sur l'accueil. | |
| 2.3 | Frais de port forfaitaires | Panier avec un puis plusieurs produits. | 3,50 € de frais de port, quel que soit le contenu, affichés avant le paiement. Même montant sur la page Stripe. | |
| 2.4 | Frais modifiés dans l'admin | `/admin/expedition` : passer à 4,00 €, enregistrer, recharger le panier. Remettre ensuite 3,50 €. | Le nouveau montant s'affiche et est facturé chez Stripe. Retour à 3,50 € vérifié. | |
| 2.5 | Moyens de paiement | Sur la page Stripe. | Seuls la carte, Apple Pay et Google Pay sont proposés. Ni Link ni aucun autre moyen. | |
| 2.6 | Apple Pay | Safari avec Wallet : payer avec Apple Pay. | Paiement accepté, commande payée. | |
| 2.7 | Google Pay | Chrome ou Android : payer avec Google Pay. | Paiement accepté, commande payée. | |
| 2.8 | Paiement refusé | Payer avec la carte `4000 0000 0000 0002`. | Stripe affiche le refus. Aucune commande payée, et le stock est libéré à l'expiration. | |
| 2.9 | Annulation sans perte du panier | Sur la page Stripe, cliquer sur le retour (←) sans payer. | Retour sur `/commande` avec le panier intact. | |
| 2.10 | Confirmation et e-mail | Après 2.1 et 2.6 : page de retour, puis boîte de réception. | E-mail de confirmation reçu, avec montant, frais de port et adresse corrects. La commande apparaît dans `/admin/commandes`. | |

## 3. Mail Club

| # | Vérification | Étapes | Attendu | Résultat |
|---|---|---|---|---|
| 3.1 | Connexion demandée | En invité, ouvrir `/infos/mail-club` et lancer la souscription. | Envoi vers la connexion, puis retour sur `/infos/mail-club`. | |
| 3.2 | Adresse validée | A saisit d'abord une adresse hors zone (code postal 97…), puis une adresse en métropole. | L'adresse hors zone est refusée sur dourya.fr avant Stripe. L'adresse en métropole est acceptée. | |
| 3.3 | Souscription | A souscrit avec la carte `4242`. | Abonnement actif dans Mon compte, et pack du mois visible dans `/admin/mail-club` avec l'adresse validée. | |
| 3.4 | E-mail | Boîte de réception de A. | E-mail de début d'abonnement reçu. | |
| 3.5 | Résiliation | A résilie depuis Mon compte. | Résiliation en fin de période, et un seul e-mail de résiliation. | |

## 4. Après la recette

- « Prêt à ouvrir » (`/admin/pret-a-ouvrir`) : le contrôle « Moyens de paiement Stripe : carte seule, Link désactivé » est vert.
- Tableau de bord Stripe (mode test) : chaque webhook est livré avec une réponse 200, sans nouvelle tentative en échec.
- Remettre les frais de port à 3,50 € si 2.4 les a modifiés.
- Le jour de la fusion : mettre à jour la date de version des CGV (`docs/CGV-DOURYA.md` et la page `/infos/cgv`).

## Hors recette

- Vitest 5 : reporté à la maintenance. Les 3 alertes `npm audit` restantes ne concernent que l'outillage de test (l'audit de production ne trouve aucune vulnérabilité).
