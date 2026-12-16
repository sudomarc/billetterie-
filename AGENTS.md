# Règles de travail pour les agents et développeurs

Ce document définit les règles obligatoires de tout travail dans le dépôt Billetterie CARBONE.

## 1. Principes généraux

- **Autonomie GitHub** : travailler sur une branche dédiée et passer par une Pull Request ; aucun push direct sur `main`.
- **Une PR = un lot cohérent** : ne pas mélanger des fonctionnalités sans lien.
- **Preuve avant affirmation** : ne jamais déclarer un test, build, déploiement ou merge réussi sans résultat vérifiable.
- **Sécurité d'abord** : aucun secret en clair et aucune écriture dans les ressources de production pendant le développement ou les tests.
- **Source de vérité** : les décisions produit validées dans le cahier des charges priment sur les issues, README, ADR et code historiques. Corriger ces artefacts s'ils contredisent le produit.

## 2. Architecture produit obligatoire

Le produit comporte exactement deux applications mobiles natives :

1. `apps/client` — application client publique pour découvrir les événements, acheter et retrouver les billets.
2. `apps/admin` — application d'administration privée pour le propriétaire, les associés et les contrôleurs.

Les deux applications utilisent Expo / React Native et TypeScript. Les cibles finales sont Android et iOS ; la démonstration initiale cible Android.

**Aucun site web n'est prévu.** Ne pas créer de troisième frontend, site vitrine, catalogue web, page événement HTML, application Next.js ou fallback web sans décision explicite du propriétaire du produit. Les liens d'événements ouvrent l'écran correspondant dans l'application client par lien profond.

Les deux applications partagent le backend et les packages métier, mais leurs droits restent séparés et appliqués côté backend.

## 3. Workflow obligatoire

1. Lire intégralement `AGENTS.md`, `CONTRIBUTING.md`, les ADR pertinentes et l'issue.
2. Vérifier les décisions produit et les dépendances.
3. Examiner le code existant et identifier la cause racine.
4. Créer une branche dédiée depuis `main` à jour.
5. Implémenter le changement minimal correct et ajouter les tests pertinents.
6. Exécuter les contrôles disponibles : lint, types, tests, export natif et sécurité.
7. Examiner le diff complet et les fichiers générés.
8. Créer une PR détaillée liée à l'issue.
9. Attendre les contrôles requis, corriger les échecs et effectuer une auto-revue.
10. Fusionner en squash après vérification et contrôles réussis ; vérifier ensuite l'état de la PR et de l'issue.

## 4. Conventions

- Branche : `fix/<numero>-<slug>`, `feat/<numero>-<slug>` ou `chore/<numero>-<slug>`.
- Commit : Conventional Commits (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`).
- PR : titre préfixé et corps expliquant changements, tests, limites et issue liée.
- TypeScript strict ; pas de `any` sans justification.

## 5. Code et sécurité

- Séparer domaine, infrastructure et présentation.
- Valider toutes les entrées et autorisations côté serveur.
- Utiliser RLS pour les tables accessibles via Supabase.
- Toute opération financière doit être idempotente et auditée.
- Les commandes, paiements, réservations de stock et validations QR doivent être cohérents sous concurrence.
- Les secrets Mobile Money, clés privées et secrets de webhook restent côté serveur.
- Les applications mobiles n'embarquent que les clés publiques prévues pour le client Supabase.

## 6. Environnements

| Environnement | Usage | Données | Paiements |
| --- | --- | --- | --- |
| local | Développement | Supabase local / données synthétiques | Mock / sandbox |
| CI | Vérifications | Base éphémère | Mock |
| staging | Recette | Projet staging | Sandbox |
| production | Exploitation | Projet production | Réel après autorisations |

Aucune migration, modification de configuration, action Auth/Storage ou écriture SQL de production depuis les travaux de développement.

## 7. Qualité des applications

- Tester les parcours natifs sur Android et iOS selon la disponibilité des environnements ; signaler clairement les plateformes non testées.
- Accessibilité : libellés accessibles, ordre de focus cohérent, contrastes suffisants, zones tactiles adaptées et lecteurs d'écran.
- Couvrir les états de chargement, erreur, succès et vide.
- Aucun bouton décoratif ou fausse confirmation.
- Un paiement n'est confirmé qu'après preuve serveur fiable.

## 8. Documentation

- Mettre à jour README et ADR lorsqu'une décision d'architecture change.
- Maintenir l'issue et le cahier des charges cohérents avec la décision produit.
- Ne pas conserver une description contradictoire comme décision active ; marquer explicitement les ADR supersédées.

## 9. Références

- Cahier des charges : https://app.notion.com/p/43731ae8429b81a2bf3bf5a2b8dc78b1
- Issues : https://github.com/sudomarc/billetterie-/issues
- ADR : `docs/adr/`
