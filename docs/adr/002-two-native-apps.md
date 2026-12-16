# ADR-002 : Deux applications mobiles natives — client et admin

## Statut

- [x] Accepté le 16 décembre 2026
- Remplace la décision d'architecture contradictoire de l'ADR-001.

## Décision produit

Billetterie CARBONE comporte exactement deux applications :

1. **Application client** — publique, utilisée par les acheteurs pour découvrir les événements, acheter des billets et retrouver leurs billets.
2. **Application admin** — privée, utilisée par le propriétaire, les associés et les contrôleurs pour gérer les événements, les ventes, les opérations et le contrôle d'accès.

Il ne doit exister aucun troisième frontend, site vitrine, site public, catalogue web, page événement HTML ou application Next.js dans ce produit.

## Plateformes

- Les deux applications sont des applications mobiles natives Android et iOS.
- La démonstration initiale cible Android.
- iOS reste dans la cible et sera livré ultérieurement.
- Aucune sortie web Expo n'est incluse dans la configuration du produit ou la CI.

## Stack retenue

- Expo / React Native pour les deux applications.
- TypeScript comme langage applicatif.
- pnpm workspaces et Turborepo pour le monorepo.
- Supabase / PostgreSQL comme backend partagé, avec Auth, RLS, Storage et fonctions serveur.
- Packages TypeScript partagés pour les types, schémas de validation et règles métier.

## Frontières système

| Surface | Responsabilité | Accès |
| --- | --- | --- |
| `apps/client` | Découverte d'événements, achat et consultation des billets | Public et authentification client selon les règles métier |
| `apps/admin` | Événements, catégories, stocks, ventes, gestion et scanner QR | Utilisateurs autorisés uniquement |
| Supabase | Données, authentification, autorisations, logique serveur et intégrations | Contrôle serveur et RLS |

L'application client ne reçoit jamais de droits d'administration. L'application admin n'est pas publique. Les autorisations sont vérifiées côté backend et ne reposent pas uniquement sur le masquage d'écrans.

## Liens d'événements

Les liens partagés doivent ouvrir la fiche événement native dans l'application client. Les liens profonds d'application sont la destination produit ; ils ne constituent pas une page web.

Le domaine, les liens universels Android / iOS HTTPS, ainsi que le comportement lorsqu'aucune application n'est installée ne sont pas décidés ici. Aucun fallback web ne doit être ajouté par défaut.

## Conséquences

- Le monorepo contient seulement `apps/client` et `apps/admin` comme applications.
- Les deux apps réutilisent les packages partagés et le même backend, tout en conservant des permissions distinctes.
- Les scripts et workflows vérifient les deux exports natifs Android / iOS.
- Les configurations, dépendances et commandes propres à Next.js/Vercel sont supprimées.
- Les issues décrivant les parcours web sont réinterprétées en parcours natifs dans l'application client.

## Hors périmètre de cette décision

- Le choix du domaine et la configuration des liens universels HTTPS.
- Le fallback si l'application client n'est pas installée.
- Les détails UI et les parcours métier, qui restent suivis dans les issues dédiées.
- La mise en production et les comptes de distribution App Store / Google Play.
