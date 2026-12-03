# Mentions légales DOURYA

> **Statut : texte validé par DOURYA le 3 décembre 2026, publié avec la PR d'ouverture.**
> Le texte publié vit dans le code : `src/app/infos/mentions-legales/page.tsx` (page https://dourya.fr/infos/mentions-legales). L'identité du vendeur (adresse, téléphone, SIREN, version) est dans `src/config/legal.ts`.
> Toute modification se fait dans la page, puis la date `legalIdentity.version` est mise à jour.

## Notes pour l'équipe (à ne pas publier)

- SIREN : vide dans `src/config/legal.ts` tant qu'il n'est pas attribué. La page affiche « en cours d'attribution » et « Prêt à ouvrir » bloque l'ouverture (contrôle `siren`).
- Hébergeur Vercel : adresse tirée de la politique de confidentialité officielle de Vercel. Aucun numéro de téléphone public trouvé (contact : vercel.com/contact). La LCEN demande le téléphone de l'hébergeur : à compléter si Vercel en publie un.
- Fan-art : aucune mention publiée. Voir `docs/validation-lizzie.md` avant d'affirmer quoi que ce soit.
- Article exact de la LCEN (numérotation revue par la loi SREN de 2024) : à vérifier.
