# Guide de contribution

Ce guide s'applique aux deux applications natives de Billetterie CARBONE et au backend partagé.

## 1. Architecture à respecter

- `apps/client` : application client publique.
- `apps/admin` : application d'administration privée.
- Les deux apps utilisent Expo / React Native et ciblent Android et iOS.
- La démonstration initiale cible Android.
- **Aucun site web, frontend Next.js, catalogue web ou page événement HTML n'est prévu.** Les liens d'événements ouvrent les fiches natives dans l'application client.
- Les apps partagent le backend Supabase et les packages métier, mais pas leurs permissions.

## 2. Processus de contribution

1. Vérifier qu'une issue couvre le travail.
2. Lire les critères d'acceptation et les décisions Notion/ADR pertinentes.
3. Vérifier qu'aucune PR ouverte ne traite déjà le même sujet.
4. Créer une branche dédiée depuis `main` à jour.
5. Faire des commits atomiques avec Conventional Commits.
6. Ajouter ou mettre à jour les tests.
7. Créer une PR liée à l'issue ; ne jamais pousser directement sur `main`.

Exemple :

```bash
git checkout main
git pull origin main
git checkout -b issue/<numero>-<description>
```

## 3. Stack et structure

- Expo / React Native pour les apps client et admin.
- TypeScript strict.
- Supabase / PostgreSQL pour les données et le backend.
- pnpm workspaces + Turborepo.
- Packages métier partagés dans `packages/shared`.

Privilégier les primitives natives React Native (`View`, `Text`, `Pressable`, `TextInput`, etc.). Ne pas introduire de dépendance à Next.js, au DOM ou à une plateforme web.

## 4. Commandes de vérification

Depuis la racine :

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check
```

`pnpm build` exporte les bundles natifs Android et iOS. Il ne doit pas produire de bundle web.

Pour démarrer les apps :

```bash
pnpm --filter @billetterie/client start
pnpm --filter @billetterie/admin start
```

## 5. Standards de code

- TypeScript strict et types explicites.
- Composants React Native fonctionnels et hooks.
- Logique métier hors des composants UI.
- Validation d'entrée et autorisation côté serveur.
- Erreurs typées et états UI explicites.
- Pas de secrets, de code mort ou de logs sensibles committés.

## 6. Données et sécurité

- Migrations SQL versionnées dans `supabase/migrations/`.
- RLS activé et testé sur toutes les tables exposées.
- Données synthétiques pour les tests.
- Aucune écriture dans la base, les utilisateurs, les paiements ou la configuration de production.
- Les webhooks Mobile Money sont authentifiés, idempotents et réconciliables.
- Les opérations de stock, paiement et scan QR sont protégées contre les doublons et la concurrence.

## 7. Accessibilité mobile

- Libellés accessibles et ordre de focus cohérent.
- Contrastes suffisants et zones tactiles adaptées.
- Tester TalkBack sur Android et VoiceOver sur iOS.
- Vérifier les tailles de texte système et les erreurs de saisie.
- Les états chargement, erreur, succès et vide sont conçus et testés.

## 8. Pull Request et fusion

La PR doit inclure :
- Le périmètre et la justification.
- L'issue liée (`Fixes #<numero>`).
- Les contrôles réellement exécutés et leurs résultats.
- Les captures ou preuves pertinentes.
- Les limites restantes et les plateformes non testées.

Avant fusion : relire le diff, obtenir les validations requises, vérifier les contrôles CI, corriger tous les échecs, puis effectuer un squash merge. Vérifier que GitHub confirme le merge.

## 9. Documentation

Toute évolution d'architecture met à jour README et ADR. Les documents ne doivent pas contredire les décisions produit validées. La décision actuellement en vigueur est ADR-002.
