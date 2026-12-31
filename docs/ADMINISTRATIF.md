# Informations administratives DOURYA

> Point unique pour l'équipe : identité du vendeur, prestataires, démarches en cours.
> Ce fichier n'est pas publié. Le texte publié vit dans le code : identité dans `src/config/legal.ts`, pages dans `src/app/infos/`.
> En cas d'écart, le code fait foi : corriger ce fichier.

## Identité du vendeur

| Élément | Valeur | Où la changer |
| --- | --- | --- |
| Nom commercial | DOURYA | `legalIdentity.tradeName` |
| Exploitante | Lizzie Grohens, entrepreneure individuelle (EI) | `legalIdentity.owner`, `status` |
| Adresse | 5, rue Maurice Fonvieille, 31120 Portet-sur-Garonne, France | `legalIdentity.street`, `city` |
| SIREN | **132 794 132** | `legalIdentity.siren` |
| TVA | TVA non applicable, art. 293 B du CGI | `legalIdentity.vatMention` |
| Directrice de la publication | Lizzie Grohens | `legalIdentity.publicationDirector` |
| Version des textes légaux | 31 décembre 2026 | `legalIdentity.version` |
| Copyright du pied de page | © DOURYA | `copyrightHolder` dans `src/config/site.ts` |
| Crédit du site | « Site réalisé par JavaChrist », lien vers javachrist.fr | `siteCredit` dans `src/config/site.ts` |

Le SIREN est saisi dans `src/config/legal.ts` (9 chiffres). Les pages légales et le pied de page l’affichent groupé par trois (`formattedSiren`). Tant qu’il est vide, Mentions légales affiche « en cours d'attribution » et le contrôle `siren` de « Prêt à ouvrir » reste rouge.

## Contact client

- E-mail : contact@dourya.fr, réponse sous 2 jours ouvrés.
- Téléphone : 07 68 14 35 76, du lundi au vendredi, de 10 h à 17 h.
- Courrier et retours : Lizzie Grohens, DOURYA, 5, rue Maurice Fonvieille, 31120 Portet-sur-Garonne.
- Réseaux sociaux : `socialLinks` dans `src/config/site.ts`.

## Prestataires

| Rôle | Prestataire | Coordonnées publiées |
| --- | --- | --- |
| Hébergement du site | Vercel Inc. (États-Unis) | 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Tél. +1 559 288 7060 |
| Base de données, comptes, fichiers | Google Cloud / Firebase, Google Ireland Limited | Gordon House, Barrow Street, Dublin 4, Irlande. Tél. +353 1 543 1000. Données en France (région Paris) |
| Paiement et abonnement | Stripe Payments Europe Ltd (Irlande) | voir la politique de confidentialité |
| E-mails transactionnels | Resend (États-Unis) | voir la politique de confidentialité |
| Transport | La Poste | — |
| Médiation de la consommation | Médiation Consommation Développement (MED CONSO DEV) | c/o Centre d'Affaires Stéphanois SAS, immeuble L'Horizon – Esplanade de France, 3, rue J. Constant Milleret, 42000 Saint-Étienne. Saisine : medconsodev.eu |

**Vercel, sources (vérifiées le 3 décembre 2026)** : l'adresse vient de la politique de confidentialité (vercel.com/legal/privacy-notice) et du DPA (vercel.com/legal/dpa). Vercel ne publie pas de standard téléphonique : le seul numéro public est celui de son agent désigné pour les signalements de contenu (vercel.com/legal/dmca-policy, dmca@vercel.com). Il est repris comme téléphone de l'hébergeur, ce que la LCEN demande. À remplacer si Vercel publie un numéro général.

## Données : purge automatique (TTL Firestore)

Deux collections portent un champ `expiresAt` et doivent être purgées par Firestore : `emailLog` et `rateLimits`. La politique TTL s'active une fois par projet, hors du code.

Console : Firebase → Firestore Database → onglet « Durée de vie (TTL) » → Créer une règle → groupe de collections `emailLog`, champ `expiresAt`. Recommencer avec `rateLimits`.

Ou en ligne de commande (gcloud connecté au compte propriétaire) :

```powershell
gcloud firestore fields ttls update expiresAt --collection-group=emailLog --enable-ttl --project=dourya
```

```powershell
gcloud firestore fields ttls update expiresAt --collection-group=rateLimits --enable-ttl --project=dourya
```

Vérification, en lecture seule : `npx firebase firestore:indexes --project dourya` doit montrer dans `fieldOverrides` les deux groupes avec `"ttl": true` (actives depuis le 3 décembre 2026, aussi déclarées dans `firestore.indexes.json` pour qu'un déploiement des index ne les retire pas). Avec gcloud : `gcloud firestore fields ttls list --project=dourya`. La suppression intervient en général dans les 24 h suivant `expiresAt`, pas à la seconde.

## Démarches ouvertes

- [x] SIREN attribué et saisi dans `src/config/legal.ts` (132 794 132).
- [x] Politiques TTL `emailLog` et `rateLimits` actives (3 décembre 2026).
- [ ] Catégorie « Test » masquée de la boutique avant l'ouverture.
- [x] Autorisation de Christian pour fusionner la PR #6 et déployer en production (3 décembre 2026), SIREN communiqué plus tard.
- [ ] Première commande réelle, puis premier remboursement, vérifiés de bout en bout.
- Mail Club : ouvert le 3 décembre 2026 (`liveEnabled: true` dans `src/config/commerce.ts`). Pour fermer les nouveaux abonnements : remettre `false`.

## Historique

- `docs/RECETTE-PR5.md` : fiche de recette de la PR #5, conservée comme trace.
