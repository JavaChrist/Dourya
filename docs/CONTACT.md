# Contact DOURYA

> **Statut : texte validé par DOURYA le 3 décembre 2026, publié avec la PR d'ouverture.**
> Le texte publié vit dans le code : `src/app/infos/contact/page.tsx` (page https://dourya.fr/infos/contact). L'identité du vendeur (adresse, téléphone, SIREN, version) est dans `src/config/legal.ts`.
> Toute modification se fait dans la page, puis la date `legalIdentity.version` est mise à jour.

## Notes pour l'équipe (à ne pas publier)

- Il n'existe pas de formulaire de contact : la page ne contient que des coordonnées. Un formulaire serait un développement séparé (anti-spam, stockage, RGPD).
- Informations administratives centralisées : `docs/ADMINISTRATIF.md`.
- Coordonnées : `src/config/legal.ts`. Réseaux sociaux : `socialLinks` dans `src/config/site.ts`.
