/**
 * @billetterie/shared - Package partagé
 * Export unique pour tous les types, schémas, utilitaires et constantes
 */

// Types
export * from './types';

// Schémas Zod (validation)
export * from './schemas';

// Utilitaires (calculs, formatage, helpers)
export * from './utils';

// Constantes
export * from './constants';

// Domaine métier
export * from './domain/events';
export * from './domain/tickets';

// Paiements
export * from './payments';