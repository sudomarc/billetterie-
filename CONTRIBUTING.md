# Guide de contribution

Merci de contribuer au projet **Billetterie CARBONE**. Ce document décrit les règles à suivre pour toute contribution.

## 1. Processus de contribution

### 1.1 Avant de commencer

1. Vérifiez qu'une **issue** existe pour le travail prévu.
2. Lisez l'issue et ses critères d'acceptation.
3. Assurez-vous qu'aucune PR n'est déjà en cours sur le même sujet.
4. Discutez dans l'issue si le périmètre n'est pas clair.

### 1.2 Création de la branche

```bash
# Depuis main à jour
git checkout main
git pull origin main

# Branche nommée selon la convention
git checkout -b issue/<numero>-<description-courte>
# Exemples :
# issue/1-gouvernance-documentation
# feat/3-monorepo-initialisation
# fix/8-stock-reservation-concurrency
```

### 1.3 Développement

- **Commits atomiques** : Un commit = une logique complète.
- **Messages conventionnels** : Suivez la convention [Conventional Commits](https://www.conventionalcommits.org/).
- **Tests locaux** : Exécutez `lint`, `typecheck`, `test`, `build` avant de pousser.
- **Pas de code mort** : Supprimez le code inutilisé, n'en commentez pas.

### 1.4 Pull Request

1. Poussez votre branche : `git push -u origin <branche>`
2. Créez la PR via GitHub CLI ou l'interface web :
   ```bash
   gh pr create --title "type(scope): description" --body "$(cat <<'EOF'
   ## Description
   <Ce que fait cette PR>

   ## Issue liée
   Fixes #<numero>

   ## Tests effectués
   - [ ] Lint
   - [ ] Typecheck
   - [ ] Tests unitaires
   - [ ] Tests d'intégration
   - [ ] Build

   ## Captures d'écran / Preuves
   <Si applicable>
   EOF
   )"
   ```
3. La PR doit :
   - Avoir un titre clair et préfixé (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`).
   - Referencer l'issue : `Fixes #<numero>` ou `Relates to #<numero>`.
   - Inclure la description des changements, tests et preuves.
   - Passer tous les contrôles CI obligatoires.

### 1.5 Revue de code

- **Auto-revue** : Relisez votre propre diff avant de demander une revue.
- **Taille** : PR < 400 lignes modifiées (hors tests/générés). Au-delà, découpez.
- **Commentaires** : Répondez à tous les commentaires, résolvez les conversations.
- **Approbation** : Au moins une approbation requise avant merge.

### 1.6 Fusion

- **Squash merge** : Historique propre sur `main`.
- **Suppression branche** : Automatique après merge.
- **Fermeture issue** : Automatique via `Fixes #<numero>`.

## 2. Contrôles obligatoires (CI)

Toute PR doit passer :

| Contrôle | Outil | Seuil |
|----------|-------|-------|
| Lint | ESLint | 0 erreur, 0 warning |
| Types | TypeScript `tsc --noEmit` | 0 erreur |
| Tests unitaires | Vitest / Jest | Couverture ≥ 80% métier |
| Tests d'intégration | Vitest / Playwright | Critiques passent |
| Build | Next.js / Expo / Turbo | Succès |
| Sécurité | npm audit / Snyk / CodeQL | 0 critique / haute |

## 3. Standards de code

### 3.1 TypeScript

- `strict: true` dans `tsconfig.json`.
- Pas de `any` — utiliser `unknown` + type guards, ou typer précisément.
- Interfaces pour les objets, `type` pour les unions/primitives.
- Génériques pour les fonctions réutilisables.

### 3.2 React / Next.js / Expo

- Composants fonctionnels + hooks.
- Server Components par défaut (Next.js), Client Components seulement si nécessaire (`'use client'`).
- Props typées avec interface dédiée.
- Pas de logique métier dans les composants — extraire dans hooks/services.

### 3.3 Base de données (Supabase / PostgreSQL)

- Migrations versionnées dans `supabase/migrations/`.
- RLS activé sur **toutes** les tables exposées.
- Politiques testées dans les tests d'intégration.
- Index sur les clés étrangères et colonnes de requête fréquentes.
- `uuid` comme PK (via `gen_random_uuid()`).

### 3.4 API / Server Actions

- Validation d'entrée avec Zod (schémas partagés web/mobile).
- Gestion d'erreurs unifiée : `Result<T, E>` ou exceptions typées.
- Idempotence : clé d'idempotence requise pour toute mutation financière.
- Logs structurés (JSON) pour audit.

## 4. Tests

### 4.1 Pyramide

```
        E2E (Playwright)           ← Parcours critiques complets
       /          \
   Intégration (Vitest)           ← API, DB, services, auth
      /              \
  Unitaires (Vitest)              ← Logique pure, utils, calculs
```

### 4.2 Règles

- **Données de test** : Factories / fixtures, pas de seeds durcis.
- **Isolation** : Chaque test nettoie son état (DB, mocks, timers).
- **Noms** : `describe('Unit / Feature', () => { it('should <comportement> when <condition>', () => { ... }) })`
- **Assertions** : Une assertion logique par `it` (plusieurs `expect` OK si même concept).

### 4.3 Couverture

- **Métier critique** (paiements, stocks, permissions, QR) : 100%.
- **Services / Utils** : ≥ 80%.
- **Composants UI** : Tests d'interaction utilisateur, pas de snapshot seul.

## 5. Sécurité

- **Secrets** : Jamais en dur. Variables d'environnement uniquement.
- **Dépendances** : `npm audit` en CI, mise à jour hebdomadaire via Dependabot.
- **RLS** : Politique par rôle (owner, associate, controller) sur chaque table.
- **Validation** : Côté serveur **toujours**, Zod sur toutes les entrées.
- **CSP** : En-têtes configurés en production.
- **Rate limiting** : Sur auth, paiements, scan QR.

## 6. Accessibilité (espace client public)

- Contraste ≥ 4.5:1 (texte), 3:1 (UI).
- Focus visible et ordre logique.
- `alt` sur images, labels sur inputs.
- ARIA seulement si HTML natif insuffisant.
- Testé avec clavier seul + lecteur d'écran (NVDA/VoiceOver).

## 7. Internationalisation (futur)

- Clés i18n dans `messages/<locale>.json`.
- Pas de chaînes en dur dans le code.
- `next-intl` ou équivalent quand activé.

## 8. Documentation

- **ADR** : Pour toute décision架构有影响力 (stack, patterns, sécurité). Template : `docs/adr/template.md`.
- **README** : Commandes principales, architecture, déploiement.
- **Commentaires code** : Uniquement pour *pourquoi*, pas *quoi*.
- **JSDoc** : Sur fonctions exportées publiques (services, utils, API).

## 9. Checklist PR (à cocher dans la description)

- [ ] Issue liée (`Fixes #<numero>`)
- [ ] Branche à jour avec `main` (rebase si nécessaire)
- [ ] Commits conventionnels
- [ ] Lint passe (`npm run lint`)
- [ ] Types passent (`npm run typecheck`)
- [ ] Tests passent (`npm run test`)
- [ ] Build passe (`npm run build`)
- [ ] Couverture respectée
- [ ] Pas de secrets / console.log / code mort
- [ ] Documentation mise à jour (README, ADR, commentaires)
- [ ] Accessibilité vérifiée (si UI publique)
- [ ] Sécurité : validation serveur, RLS, idempotence

## 10. Communication

- Discussions techniques : Dans l'issue ou la PR (pas en privé).
- Décisions produit : Notion (cahier des charges) — ne pas modifier sans accord.
- Urgences / blocages : Tag `@sudomarc` dans l'issue/PR.

---

**Rappel** : Ce guide s'applique à tous — humains et agents. La qualité du produit dépend du respect de ces règles.