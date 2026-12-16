# Billetterie CARBONE

Plateforme de billetterie événementielle composée de **deux applications mobiles natives** partageant un backend.

## Applications

| Application | Dossier | Utilisateurs | Plateformes |
| --- | --- | --- | --- |
| **Client** | `apps/client` | Public : découverte, achat et accès aux billets | Android et iOS |
| **Admin** | `apps/admin` | Propriétaire, associés et contrôleurs | Android et iOS |

La démonstration initiale cible Android. iOS reste dans la cible produit.

**Il n'existe pas de site web public dans ce produit.** Aucun frontend Next.js, catalogue web, page événement HTML ou version web séparée n'est prévu. Les liens d'événements sont des liens profonds qui ouvrent l'événement dans l'application client. Les liens universels HTTPS et le comportement lorsqu'aucune application n'est installée restent à configurer lorsque le domaine sera décidé.

## Architecture

- **Applications** : Expo / React Native, TypeScript.
- **Backend partagé** : Supabase / PostgreSQL, Auth, RLS, Storage et fonctions serveur.
- **Code partagé** : packages TypeScript pour les types, schémas, règles métier et utilitaires.
- **Monorepo** : pnpm workspaces + Turborepo.
- **CI** : GitHub Actions — lint, vérification TypeScript, tests, export natif et sécurité.
- **Distribution** : Android et iOS via EAS Build, après configuration des profils et identifiants.

Les deux applications n'accordent aucun privilège par leur seule interface. Les autorisations, calculs financiers, paiements et opérations de stock sont validés côté backend.

## Gouvernance & documentation

| Document | Description |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Règles obligatoires de travail, architecture, sécurité et qualité |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branches, commits, PR, revues et contrôles |
| [docs/adr/](docs/adr/) | Décisions d'architecture |
| [Cahier des charges Notion](https://app.notion.com/p/43731ae8429b81a2bf3bf5a2b8dc78b1) | Référence fonctionnelle du produit |

## Démarrage rapide

Prérequis : Node.js 20+, pnpm 9+, Git et un environnement Expo/Android pour l'exécution sur appareil ou émulateur.

```bash
git clone https://github.com/sudomarc/billetterie-.git
cd billetterie-
pnpm install
cp .env.example .env.local
```

Configurer dans `.env.local` les variables Supabase documentées dans `.env.example`.

Démarrer les deux applications :

```bash
pnpm dev
```

Ou démarrer une application individuellement :

```bash
pnpm --filter @billetterie/client start
pnpm --filter @billetterie/admin start
```

## Commandes qualité

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check
```

`pnpm build` exporte les bundles natifs Android et iOS des deux applications. Il ne construit aucun bundle web.

## Structure

```text
billetterie-/
├── apps/
│   ├── client/              # Application client native Expo
│   └── admin/               # Application admin native Expo
├── packages/
│   ├── shared/              # Types, schémas, domaine et utilitaires
│   └── config/              # Configurations TypeScript, ESLint, Prettier
├── supabase/
│   ├── migrations/
│   └── seed/
├── docs/
│   └── adr/
├── .github/workflows/
├── AGENTS.md
├── CONTRIBUTING.md
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

## Environnements et secrets

- Les secrets ne sont jamais commités.
- Les applications mobiles utilisent les variables publiques Expo pour l'URL Supabase et la clé anon.
- Les clés privées, clés Mobile Money et secrets de webhook restent côté serveur.
- Les migrations et tests utilisent une base locale ou éphémère, jamais la production.

## État

Le dépôt constitue le socle technique. Les parcours métier listés dans les issues restent à implémenter et à valider ; la présence des deux applications ne signifie pas que tous les flux client ou d'administration sont déjà disponibles.

## Licence

Propriétaire — CARBONE. Tous droits réservés.
