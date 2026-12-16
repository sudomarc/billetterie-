# Billetterie CARBONE

Plateforme de billetterie événementielle — espace client public + administration mobile (Android).

## 📋 Gouvernance & Documentation

| Document | Description |
|----------|-------------|
| [`AGENTS.md`](AGENTS.md) | Règles de travail pour agents et développeurs (workflow, conventions, sécurité) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Guide de contribution : branches, commits, PR, revues, tests, standards |
| [`docs/adr/`](docs/adr/) | Architecture Decision Records (décisions techniques majeures) |
| [Cahier des charges Notion](https://app.notion.com/p/43731ae8429b81a2bf3bf5a2b8dc78b1) | Spécifications produit validées |

## 🏗 Architecture (décidée dans l'ADR #1)

- **Web public** : Next.js 15 (App Router) + TypeScript
- **Admin mobile** : Expo / React Native (Android demo, iOS ultérieur)
- **Backend / DB** : Supabase (PostgreSQL) + Auth + Realtime + Storage
- **Monorepo** : Turborepo + pnpm workspaces
- **Partage** : Packages `shared` (types, schémas Zod, utils, constantes)
- **CI/CD** : GitHub Actions (lint, typecheck, test, build, security)
- **Déploiement** : Vercel (web) + EAS Build (mobile)

## 🚀 Démarrage rapide

> **Prérequis** : Node.js 20+, pnpm 9+, Docker (pour Supabase local), GitHub CLI (`gh`)

```bash
# Cloner et installer
git clone https://github.com/sudomarc/billetterie-.git
cd billetterie-
pnpm install

# Configuration locale
cp .env.example .env.local  # Remplir les valeurs
pnpm supabase:start         # Démarre Supabase local (Docker)
pnpm db:migrate             # Applique les migrations
pnpm db:seed                # Données de test (optionnel)

# Développement
pnpm dev                    # Lance web (Next.js) + mobile (Expo)
```

## 📦 Structure du monorepo

```
billetterie-/
├── apps/
│   ├── web/                # Next.js — espace client public
│   └── admin/              # Expo — application d'administration (Android)
├── packages/
│   ├── shared/             # Types, schémas Zod, utils, constantes partagés
│   ├── ui/                 # Composants UI partagés (futur)
│   └── config/             # Config ESLint, TypeScript, Prettier partagées
├── supabase/
│   ├── migrations/         # Migrations SQL versionnées
│   └── seed/               # Données de test synthétiques
├── docs/
│   └── adr/                # Architecture Decision Records
├── .github/
│   └── workflows/          # GitHub Actions CI/CD
├── AGENTS.md               # Règles agents/développeurs
├── CONTRIBUTING.md         # Guide de contribution
├── turbo.json              # Configuration Turborepo
├── pnpm-workspace.yaml     # Workspaces pnpm
└── package.json            # Scripts racine
```

## 🧪 Tests & Qualité

```bash
# Tous les contrôles (comme en CI)
pnpm check                  # lint + typecheck + test + build

# Individuellement
pnpm lint                   # ESLint
pnpm typecheck              # TypeScript
pnpm test                   # Vitest (unit + intégration)
pnpm test:e2e               # Playwright (E2E)
pnpm build                  # Build toutes les apps
```

## 🔐 Secrets & Environnements

| Fichier | Usage | Commit |
|---------|-------|--------|
| `.env.local` | Développement local | ❌ Non (gitignore) |
| `.env.test` | Tests CI | ❌ Non (gitignore) |
| GitHub Environments | Staging / Production | ✅ Via UI GitHub |
| Vercel / Supabase Dashboard | Prod | ✅ Via UI respective |

**Règle absolue** : Aucun secret en clair dans le code ou l'historique git.

## 📱 Démonstration Android

L'application d'administration Expo cible Android pour la démo initiale.
- Build : `pnpm --filter admin build:android` (EAS Build)
- APK de démo généré via CI sur tag `demo/*`

## 📄 Licence

Propriétaire — CARBONE. Tous droits réservés.