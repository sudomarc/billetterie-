# Règles de travail pour les agents et développeurs

Ce document définit les règles obligatoires pour tout travail sur le dépôt `billetterie-`.

## 1. Principes généraux

- **Autonomie GitHub** : Tout travail passe par des branches, des Pull Requests et des contrôles CI. Aucun push direct sur `main`.
- **Une issue = une PR cohérente** : Ne pas mélanger plusieurs fonctionnalités dans une même PR.
- **Preuve avant affirmation** : Ne jamais déclarer un test passé, un build réussi ou une fusion sans en montrer la trace.
- **Sécurité d'abord** : Aucun secret en clair, aucune modification de production pendant le développement.

## 2. Workflow obligatoire par issue

Pour chaque issue traitée :

1. **Lire** intégralement l'issue et ses critères d'acceptation.
2. **Vérifier** les dépendances (issues bloquantes).
3. **Examiner** le code existant et rechercher la cause racine des problèmes éventuels.
4. **Créer une branche** dédiée depuis `main` à jour : `issue/<numero>-<slug>`.
5. **Implémenter** le changement minimal, correct et maintenable.
6. **Ajouter les tests** pertinents (unitaires, intégration, E2E).
7. **Exécuter les contrôles réels** : lint, types, tests, build, sécurité.
8. **Examiner le diff complet** et vérifier l'absence de changements non voulus.
9. **Créer une Pull Request** détaillée, liée à l'issue (`Fixes #<numero>`).
10. **Attendre les contrôles requis**, corriger les échecs, reviewer les modifications.
11. **Fusionner** après vérification et contrôles réussis (squash merge).
12. **Vérifier** que la PR est fusionnée et l'issue fermée.
13. **Passer** au travail suivant disponible.

## 3. Conventions de nommage

| Élément | Convention |
|---------|------------|
| Branche issue | `issue/<numero>-<kebab-case>` |
| Branche fix | `fix/<numero>-<kebab-case>` |
| Branche feat | `feat/<numero>-<kebab-case>` |
| Commit | `<type>(<scope>): <message>` — types : `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci` |
| PR | Titre : `<type>: <description>` — Corps : description, tests, lien issue |

## 4. Règles de code

- **TypeScript strict** : `strict: true`, pas de `any` sans justification.
- **ESLint + Prettier** : Configuration partagée, pas de warning toléré en CI.
- **Tests** : Couverture minimale 80% sur la logique métier critique.
- **Architecture modulaire** : Séparation claire domaine / infrastructure / présentation.
- **Validation côté serveur** : Jamais de confiance au frontend pour la sécurité.
- **Idempotence** : Toute opération financière doit être idempotente.
- **Journalisation** : Actions sensibles (paiements, permissions, stocks) tracées.

## 5. Gestion des secrets et environnements

- **Jamais** de secrets dans le code, les commits, les variables d'environnement commitées.
- **Fichiers `.env*.local`** ignorés par git (voir `.gitignore`).
- **Secrets partagés** : Uniquement via gestionnaire de secrets (GitHub Environments, Vercel, Supabase Vault).
- **Règle absolue** : Aucune base de données, utilisateur, paiement ou configuration de production modifiée pendant le développement/tests.
- **Paiements réels** : Activés uniquement avec intégration officielle vérifiée, accès marchand et autorisation contractuelle.

## 6. Environnements

| Environnement | Usage | Base de données | Paiements |
|---------------|-------|-----------------|-----------|
| `local` | Développement | Locale (Docker/Supabase CLI) | Mock / Sandbox |
| `test` / `ci` | Tests automatisés | Éphémère (GitHub Actions) | Mock |
| `staging` | Validation pré-prod | Staging (Supabase) | Sandbox |
| `production` | Prod | Production (Supabase) | Réel (après validation) |

## 7. Accessibilité et qualité produit

- **WCAG 2.1 AA** minimum sur l'espace client public.
- **Responsive** : Mobile-first, testé sur largeurs 375px, 768px, 1440px.
- **États UI** : Chargement, erreur, succès, vide — tous implémentés.
- **Aucun bouton décoratif** : Toute action a un handler fonctionnel.
- **Aucune fausse confirmation** : Paiement = confirmation serveur vérifiée.

## 8. Documentation continue

- **ADR** : Toute décision architecturale majeure documentée dans `docs/adr/`.
- **README** : Mis à jour à chaque changement d'architecture ou de commande principale.
- **CHANGELOG** : Généré automatiquement depuis les commits conventionnels (voir CI).

## 9. Références

- Cahier des charges : https://app.notion.com/p/43731ae8429b81a2bf3bf5a2b8dc78b1
- Issues : https://github.com/sudomarc/billetterie-/issues
- ADR : `docs/adr/`