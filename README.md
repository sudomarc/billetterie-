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

Régression backend (base Postgres éphémère, données synthétiques, après migrations) :

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security_regression.sql
```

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

## État (vérifié le 2026-12-29, review 3 cycles)

Socle technique + parcours de base. Ce qui existe réellement dans le code :

- Client : liste/détail d'événements publics, checkout en deux étapes
  (total affiché avant paiement : billets + frais fixes **une seule fois
  par commande** + commission), billets avec QR code.
- Admin : connexion, compteurs, liste/détail/création d'événement
  (une catégorie), scanner QR.
- Backend : migrations Supabase (schéma, RLS, stock atomique, checkout
  idempotent, ledger, remboursements, scans à usage unique) et régression
  de sécurité SQL sur base éphémère (`supabase/tests/security_regression.sql`).

Ce qui n'existe **pas** encore, malgré les constantes/schémas préparés :

- **Aucun paiement réel** : le checkout appelle `confirm_payment_mock`
  (sandbox, étiqueté comme tel dans l'app). Aucun webhook Orange Money /
  MTN MoMo, aucune Edge Function. **Ne pas déployer en production avec
  `confirm_payment_mock` actif** : le retirer ou le verrouiller avant
  l'intégration d'un vrai fournisseur.
- Aucune notification envoyée (la table `notifications` est alimentée,
  rien ne l'expédie : pas d'email/WhatsApp/push).
- Aucune interface de remboursement, de gestion des associés/contrôleurs,
  de finances/ledger, ni d'édition d'événement au-delà du statut.
- Pas de compte acheteur permanent : le checkout utilise une session
  invitée Supabase (rôle `customer`). **Prérequis** : activer
  « Anonymous sign-ins » dans le projet Supabase, sinon le checkout échoue.
- Devise par défaut **XOF** (trigger commission + écrans) ; GNF est
  accepté à la création d'événement mais l'alignement de la devise de
  commission exige le propriétaire. Décision produit à trancher.
- EAS : aucun `projectId` configuré ; le workflow APK échouera tant que
  `eas init` n'a pas été fait pour chaque app.
- Expo SDK 51 (ancien) : montée de version majeure à planifier séparément.

## Licence

Propriétaire — CARBONE. Tous droits réservés.
