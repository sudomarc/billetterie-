# Checklist de démonstration et de mise en production

## Démonstration sandbox

- [ ] `pnpm install`
- [ ] Base de données locale/éphémère avec migrations appliquées.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` réussis.
- [ ] Application admin Android exportée avec succès.
- [ ] Compte propriétaire, associé et contrôleur créés dans la base de test.
- [ ] Événement publié avec au moins une catégorie de billet.
- [ ] Achat client complet via `confirm_payment_mock`.
- [ ] Billet QR généré et scanné une fois.
- [ ] Second scan refusé.

## Prérequis production (bloquants externes)

- [ ] Comptes marchands Orange Money et MTN Mobile Money.
- [ ] Credentials et webhooks validés.
- [ ] Politique de remboursement approuvée.
- [ ] Frais, commissions et accords écrits.
- [ ] Monitoring, sauvegardes et restauration vérifiés.
- [ ] Conformité légale, taxes et protection des données.

## Fonctionnalités encore partielles

- E-mail et WhatsApp : in-app implémenté, canaux externes bloqués par fournisseurs.
- Ledger : écritures de base implémentées, rapports avancés à compléter.
- Paiements réels : désactivés tant que les accès marchands ne sont pas validés.
