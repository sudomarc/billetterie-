# ADR-001 : Stack technique, applications et frontières système

## Statut

- [x] Supersédé le 16 décembre 2026 par [ADR-002 — Deux applications mobiles natives](002-two-native-apps.md).

## Notice de supersession

Cette ADR est conservée comme historique de la proposition initiale. Sa décision Next.js public + Expo admin n'est plus applicable. La décision en vigueur est ADR-002 : deux applications mobiles natives distinctes, `apps/client` et `apps/admin`, toutes deux sous Expo / React Native. Aucun site web public n'est prévu.

## Contexte historique

Le produit Billetterie CARBONE comporte deux surfaces distinctes :
1. **Espace client public** — Web, accessible par lien public, découverte événements + achat billets.
2. **Administration** — Mobile (Android démo, iOS ultérieur), privée, pour propriétaire/associés/contrôleurs.

Le backend doit gérer : événements, catégories/prix/stocks, commandes, paiements (Orange Money, MTN Mobile Money), billets/QR, scans, notifications, comptabilité, remboursements, dashboard.

Contraintes du cahier des charges :
- Types d'événements variés, catégories prédéfinies + personnalisables, stocks limités/illimités.
- Ventes programmées, contrôle manuel.
- Billets à identifiants uniques, QR vérifiables côté serveur, usage unique, contrôle atomique multi-scanners.
- Paiements : Orange Money + MTN Mobile Money uniquement, confirmation serveur fiable obligatoire.
- Règles financières : partage prix billets (billetterie/organisateur), partage frais/commissions (CARBONE/billetterie), calculs monétaires précis.
- Rôles : Propriétaire, Associé (matrice permissions), Contrôleur (scan + validation min, pas finances).
- Démo Android prioritaire, iOS phase ultérieure.
- Sécurité : validation serveur, RLS, idempotence, protection survente, logs sensibles, secrets gérés.

## Options évaluées

### Option 1 : Next.js (Web) + Expo/React Native (Mobile) + Supabase/PostgreSQL (Backend) — Monorepo TypeScript

- **Description** : Stack unifiée TypeScript. Next.js 15 App Router pour le web public. Expo SDK 51+ pour l'admin mobile (React Native). Supabase (PostgreSQL + Auth + Realtime + Storage + Edge Functions) comme backend unique. Monorepo Turborepo + pnpm workspaces. Partage de code via package `shared` (types, schémas Zod, utils, constantes métier).
- **Avantages** :
  - Langage unique (TypeScript) bout-en-bout → partage réel de logique métier, types, validation.
  - Supabase = PostgreSQL managé + Auth (rôles, RLS, providers) + Realtime (stocks, scans) + Storage (QR, assets) + Edge Functions (webhooks paiements) → réduit l'infrastructure.
  - Expo = développement mobile natif + web possible, EAS Build pour CI/CD, mises à jour OTA.
  - Next.js 15 = Server Components, Actions, streaming, ISR, performance web optimale.
  - Turborepo = builds parallèles, cache intelligent, affected-only CI.
  - Écosystème mûr, communauté forte, recrutement facile.
  - Déploiement : Vercel (web) + EAS (mobile) → plateformes spécialisées.
- **Inconvénients** :
  - Verrouillage partiel sur Supabase/Vercel/Expo (mitigé : PostgreSQL standard, React Native standard).
  - Courbe d'apprentissage Supabase RLS/Edge Functions si équipe novice.
  - Expo : certaines librairies natives nécessitent config plugins / prebuild.
- **Coût / Complexité** : Modéré. Supabase Pro ~25$/mois/projet, Vercel Pro ~20$/mois, EAS Build inclus plan gratuit puis payant. Infrastructure gérée = moins d'ops.
- **Alignement cahier des charges** : **Excellent**. Couvre tous les besoins : auth rôles, RLS, realtime pour stocks/scans atomiques, Edge Functions pour webhooks paiements idempotents, types partagés pour validation cohérente web/mobile.

### Option 2 : Next.js (Web) + React Native CLI (Mobile) + Backend custom (Node.js/Express + PostgreSQL)

- **Description** : Backend API REST/GraphQL custom (Node.js/Express ou Fastify + Prisma/Drizzle + PostgreSQL). Auth custom (JWT + roles). Mobile via React Native CLI (pas Expo).
- **Avantages** :
  - Contrôle total sur backend, pas de vendor lock-in.
  - Flexibilité maximale sur schéma API, logique complexe.
- **Inconvénients** :
  - **Duplication massive** : Auth, RLS, Realtime, Storage, Webhooks à réimplémenter.
  - **Pas de partage de types/validation** naturel entre web/mobile/backend (nécessite tooling complexe : tRPC, GraphQL Codegen, ou OpenAPI + générateurs).
  - Infrastructure à gérer : DB, Auth, Realtime, Queue, Monitoring, Backups, Scaling.
  - React Native CLI = config native complexe, builds lents, pas d'OTA natif.
  - Temps de développement >> pour atteindre parité fonctionnelle Supabase.
- **Coût / Complexité** : **Élevé**. Infrastructure + dev backend + dev mobile CLI + outillage partage.
- **Alignement cahier des charges** : Faible. Réinventer RLS atomique, realtime stocks, webhooks idempotents = risque d'erreurs critiques (survente, double paiement).

### Option 3 : Next.js (Web + Mobile Web) + PWA seulement, pas d'app native

- **Description** : Une seule app Next.js, responsive, installable comme PWA. Pas d'app mobile native.
- **Avantages** :
  - Codebase unique, déploiement unique.
  - Développement le plus rapide initialement.
- **Inconvénients** :
  - **Non conforme** : Cahier des charges exige démo **Android native** (scanner QR caméra, fonctionnement hors-ligne partiel, UX native attendue pour admin).
  - Scanner QR caméra en PWA = permissions limitées, performance moindre, pas d'accès direct caméra continu.
  - Notifications push natives complexes sur PWA (iOS support limité).
  - Administration = usage intensif, besoin UX native (lists, gestures, offline).
- **Coût / Complexité** : Faible initialement, mais **ne répond pas au besoin**.
- **Alignement cahier des charges** : **Non conforme** (exigence Android natif explicite).

### Option 4 : Flutter (Mobile) + Next.js (Web) + Supabase

- **Description** : Admin en Flutter/Dart, Web en Next.js/TypeScript, Backend Supabase.
- **Avantages** :
  - Flutter = performance native, UI cohérente, single codebase mobile.
  - Supabase a SDK Flutter officiel.
- **Inconvénients** :
  - **Deux langages** (Dart + TypeScript) → pas de partage de types/validation/logique métier direct.
  - Écosystème Flutter pour backend Supabase moins mûr que JS/TS.
  - Équipe : expertise TypeScript/React attendue, pas Flutter.
  - Recrutement/maintenance : deux stacks.
- **Coût / Complexité** : Modéré-Élevé (double stack).
- **Alignement cahier des charges** : Moyen. Fonctionnel mais perd l'avantage majeur du partage TypeScript.

## Périmètre des surfaces et frontières système

### Surfaces applicatives

| Surface | Application | Utilisateurs | Déploiement |
|---------|-------------|--------------|-------------|
| **Espace client public** | `apps/web` (Next.js) | Clients finaux, lien public partageable | Vercel |
| **Administration mobile** | `apps/admin` (Expo) | Propriétaire, associés, contrôleurs | EAS Build (Android) |
| **Backend** | Supabase (PostgreSQL + Auth + Realtime + Storage + Edge Functions) | Consommé par web et mobile | Supabase Cloud (projets séparés par env) |

### Frontières

- **Le web public ne contient aucune logique de permission** : il expose uniquement les événements en vente et le checkout ; toute règle métier est appliquée côté PostgreSQL (RLS + fonctions) et Edge Functions.
- **L'app admin authentifie via Supabase Auth** et n'affiche que ce que les policies RLS autorisent ; la matrice de permissions (owner/associate/controller) est portée par le modèle de données, jamais par le client.
- **Le scanner (contrôleur)** consomme une fonction de validation atomique (Postgres) qui refuse le double usage d'un billet, quel que soit le nombre de scanners simultanés.
- **Les webhooks de paiement** (Orange Money, MTN MTN MoMo) arrivent sur des Edge Functions dédiées : vérification de signature, idempotence par identifiant de transaction opérateur, écriture du ledger — jamais de confiance au frontend.

### Périmètre mobile Android / iOS

- **Démonstration initiale : Android uniquement** (admin + scan QR).
- **iOS : prévu en phase ultérieure**, sans refonte — Expo permet la sortie iOS par simple build additionnel ; les dépendances choisies devront avoir un support iOS.
- **L'espace client reste 100% web** (aucune app client native prévue).

### Environnements

| Environnement | Web | Mobile | Base de données | Paiements |
|---------------|-----|--------|-----------------|-----------|
| `local` | `next dev` | `expo start` | Supabase CLI (Docker) | Mock / sandbox |
| `ci` | build + tests | typecheck + tests | Postgres éphémère (service container) | Mock |
| `staging` | Vercel preview + domaine staging | EAS profile `preview` | Projet Supabase staging | Sandbox opérateurs |
| `production` | Vercel prod | EAS profile `production` | Projet Supabase production | Réel (après autorisations) |

### Migrations, observabilité, sauvegardes

- **Migrations** : SQL versionné dans `supabase/migrations/`, appliqué via `supabase db push` (staging d'abord, production après validation) ; testées en CI sur Postgres éphémère avec données synthétiques.
- **Observabilité** : logs structurés des Edge Functions, table d'audit applicative pour actions sensibles (paiements, permissions, scans), Supabase Dashboard pour métriques DB ; alertes via drains vers un canal d'équipe.
- **Sauvegardes** : sauvegardes quotidiennes Supabase (plan Pro, PITR si nécessaire) ; export SQL hebdomadaire hors plateforme avant chaque mise en production notable.

## Décision

**Choisi** : **Option 1** — Next.js (Web) + Expo/React Native (Mobile) + Supabase/PostgreSQL — Monorepo TypeScript (Turborepo + pnpm)

**Justification** :
- **Partage TypeScript réel** : Types DB, schémas Zod, calculs financiers, constants métier partagés web/mobile/backend → cohérence garantie, zéro duplication.
- **Supabase couvre 80%+ du backend requis** : Auth (rôles), RLS (permissions par rôle), Realtime (stocks atomiques, scans multi-scanners), Edge Functions (webhooks paiements idempotents), Storage (QR codes), Postgres (données relationnelles, transactions, ledger).
- **Expo = Android démo rapide + iOS futur** : EAS Build, OTA, SDK 51+ stable, React Native 0.76+.
- **Next.js 15 = Web public performant** : Server Components, Actions, ISR, streaming, SEO.
- **Turborepo = CI/CD efficace** : Affected builds, cache remote, parallélisation.
- **Coût opérationnel maîtrisé** : Services gérés, focus sur le produit pas l'infra.

## Conséquences

### Positives

- Vélocité élevée : backend "presque prêt" via Supabase, focus sur logique métier.
- Cohérence types/validation web ↔ mobile ↔ backend.
- Scans QR atomiques via Realtime + Postgres `FOR UPDATE` / advisory locks.
- Déploiement découplé : Vercel (web) + EAS (mobile) + Supabase (DB).
- Évolutivité : Supabase gère la charge, Vercel/EAS gèrent le frontend.

### Négatives / Risques

- **Vendor lock-in Supabase/Vercel/Expo** : Atténuation — PostgreSQL standard, React Native standard, Next.js standard. Migration possible (ex: Supabase → Neon/RDS + PgBouncer, Vercel → AWS/Cloudflare, Expo → RN CLI).
- **RLS complexe** : Policies par rôle sur 15+ tables. Atténuation — Tests d'intégration obligatoires, patterns documentés, revue sécurité par ADR dédié.
- **Edge Functions (Deno) vs Node.js** : Webhooks paiements en Deno. Atténuation — Logique métier dans `shared` (TS), Edge Functions = thin wrappers.
- **Expo prebuild / config plugins** : Pour modules natifs (scanner caméra, biometrie). Atténuation — Documentation interne, plugins officiels privilégiés.

### Atténuation

- ADR dédiés pour : RLS patterns (#2), Webhooks paiements idempotents (#3), Calculs monétaires (#4), Partage code `shared` (#5).
- Proof-of-concept early : Auth + RLS + Realtime stock + Scan QR atomique (spike technique avant issue #5).
- Monitoring coûts Supabase/Vercel/EAS dès staging.

## Implémentation

- [x] ADR créé et validé
- [ ] Issue #3 : Initialiser monorepo (Turborepo, pnpm, apps web/admin, packages shared/ui/config)
- [ ] Issue #4 : CI/CD (GitHub Actions : lint, typecheck, test, build, security)
- [ ] Issue #5 : Modèle de données + migrations Supabase + RLS
- [ ] Issue #6 : Auth + permissions (rôles, policies)
- [ ] Spike technique : Scan QR atomique multi-scanners (Realtime + Postgres locking)

## Références

- Issue liée : #2
- Cahier des charges : https://app.notion.com/p/43731ae8429b81a2bf3bf5a2b8dc78b1
- Supabase Docs : https://supabase.com/docs
- Expo Docs : https://docs.expo.dev
- Next.js 15 Docs : https://nextjs.org/docs
- Turborepo Docs : https://turbo.build/repo/docs