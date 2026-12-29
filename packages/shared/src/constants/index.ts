/**
 * Constantes partagées - configuration, limites, messages
 * Source de vérité unique pour les valeurs configurables
 */

// ============================================
// Configuration générale
// ============================================

export const APP_NAME = 'Billetterie CARBONE';
export const APP_VERSION = '0.1.0';

export const DEFAULT_CURRENCY = 'XOF';
export const SUPPORTED_CURRENCIES = ['XOF', 'GNF', 'EUR', 'USD'] as const;

export const DEFAULT_LOCALE = 'fr-FR';
export const SUPPORTED_LOCALES = ['fr-FR', 'en-US'] as const;

// ============================================
// Limites métier
// ============================================

export const LIMITS = {
  // Événements
  EVENT_NAME_MAX_LENGTH: 200,
  EVENT_DESCRIPTION_MAX_LENGTH: 5000,
  EVENT_CATEGORY_MAX_LENGTH: 100,
  EVENT_VENUE_NAME_MAX_LENGTH: 200,
  EVENT_VENUE_ADDRESS_MAX_LENGTH: 500,

  // Catégories billets
  TICKET_CATEGORY_NAME_MAX_LENGTH: 100,
  TICKET_CATEGORY_DESCRIPTION_MAX_LENGTH: 2000,
  MAX_TICKET_CATEGORIES_PER_EVENT: 50,
  MAX_TICKET_PRICE_CENTS: 10_000_000, // 100,000 XOF
  MIN_TICKET_PRICE_CENTS: 0,

  // Stocks
  MAX_STOCK_PER_CATEGORY: 1_000_000,
  UNLIMITED_STOCK: null,

  // Commandes
  MAX_TICKETS_PER_ORDER: 20,
  MAX_LINES_PER_ORDER: 20,
  MAX_ORDERS_PER_EVENT: 500_000,
  MIN_QUANTITY_PER_LINE: 1,
  MAX_QUANTITY_PER_LINE: 20,

  // Commission et frais
  MAX_COMMISSION_RATE_BPS: 10000, // 100%
  MIN_COMMISSION_RATE_BPS: 0,
  MAX_FIXED_FEES_CENTS: 1_000_000, // 10,000 XOF
  MIN_FIXED_FEES_CENTS: 0,

  // Parts (basis points)
  SHARES_TOTAL_BPS: 10000,

  // Utilisateurs
  MAX_ASSOCIATES_PER_ORGANIZER: 50,
  MAX_CONTROLLERS_PER_EVENT: 100,

  // Scans
  SCAN_IDEMPOTENCY_WINDOW_MS: 5000, // fenêtre anti-double-scan
  MAX_CONCURRENT_SCANS_PER_TICKET: 1,

  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,

  // Fichiers
  MAX_COVER_IMAGE_SIZE_MB: 5,
  MAX_QR_CODE_SIZE_MB: 1,
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
} as const;

// ============================================
// Clés de configuration (variables d'environnement)
// ============================================

export const ENV_KEYS = {
  // Supabase
  SUPABASE_URL: 'EXPO_PUBLIC_SUPABASE_URL',
  SUPABASE_ANON_KEY: 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  SUPABASE_SERVICE_ROLE_KEY: 'SUPABASE_SERVICE_ROLE_KEY',
  DATABASE_URL: 'DATABASE_URL',

  // Paiements
  ORANGE_MONEY_MERCHANT_KEY: 'ORANGE_MONEY_MERCHANT_KEY',
  ORANGE_MONEY_MERCHANT_SECRET: 'ORANGE_MONEY_MERCHANT_SECRET',
  ORANGE_MONEY_WEBHOOK_SECRET: 'ORANGE_MONEY_WEBHOOK_SECRET',
  MTN_MOMO_API_KEY: 'MTN_MOMO_API_KEY',
  MTN_MOMO_API_SECRET: 'MTN_MOMO_API_SECRET',
  MTN_MOMO_WEBHOOK_SECRET: 'MTN_MOMO_WEBHOOK_SECRET',

  // Notifications
  RESEND_API_KEY: 'RESEND_API_KEY',
  WHATSAPP_API_TOKEN: 'WHATSAPP_API_TOKEN',
  WHATSAPP_PHONE_NUMBER_ID: 'WHATSAPP_PHONE_NUMBER_ID',
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'WHATSAPP_WEBHOOK_VERIFY_TOKEN',

  // Stockage
  SUPABASE_STORAGE_BUCKET_TICKETS: 'SUPABASE_STORAGE_BUCKET_TICKETS',
  SUPABASE_STORAGE_BUCKET_COVERS: 'SUPABASE_STORAGE_BUCKET_COVERS',

  // App
  APP_URL: 'EXPO_PUBLIC_APP_URL',
  ADMIN_APP_SCHEME: 'ADMIN_APP_SCHEME',
} as const;

// ============================================
// Rôles et permissions
// ============================================

export const ROLES = {
  OWNER: 'owner' as const,
  ASSOCIATE: 'associate' as const,
  CONTROLLER: 'controller' as const,
  CUSTOMER: 'customer' as const,
} as const;

export const ROLE_HIERARCHY = {
  [ROLES.OWNER]: 3,
  [ROLES.ASSOCIATE]: 2,
  [ROLES.CONTROLLER]: 1,
} as const;

export const ASSOCIATE_PERMISSION_KEYS = [
  'can_manage_events',
  'can_manage_tickets',
  'can_view_finances',
  'can_manage_refunds',
  'can_manage_associates',
  'can_view_analytics',
] as const;

export const DEFAULT_ASSOCIATE_PERMISSIONS = {
  can_manage_events: false,
  can_manage_tickets: false,
  can_view_finances: false,
  can_manage_refunds: false,
  can_manage_associates: false,
  can_view_analytics: false,
} as const;

// ============================================
// Statuts
// ============================================

export const EVENT_STATUSES = {
  DRAFT: 'draft' as const,
  PUBLISHED: 'published' as const,
  SALES_OPEN: 'sales_open' as const,
  SALES_CLOSED: 'sales_closed' as const,
  ONGOING: 'ongoing' as const,
  COMPLETED: 'completed' as const,
  CANCELLED: 'cancelled' as const,
} as const;

export const EVENT_STATUS_TRANSITIONS: Record<string, string[]> = {
  [EVENT_STATUSES.DRAFT]: [EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.CANCELLED],
  [EVENT_STATUSES.PUBLISHED]: [EVENT_STATUSES.SALES_OPEN, EVENT_STATUSES.CANCELLED],
  [EVENT_STATUSES.SALES_OPEN]: [EVENT_STATUSES.SALES_CLOSED, EVENT_STATUSES.ONGOING, EVENT_STATUSES.CANCELLED],
  [EVENT_STATUSES.SALES_CLOSED]: [EVENT_STATUSES.ONGOING, EVENT_STATUSES.CANCELLED],
  [EVENT_STATUSES.ONGOING]: [EVENT_STATUSES.COMPLETED, EVENT_STATUSES.CANCELLED],
  [EVENT_STATUSES.COMPLETED]: [],
  [EVENT_STATUSES.CANCELLED]: [],
} as const;

export const EVENT_STATUS_LABELS_FR: Record<string, string> = {
  draft: 'Brouillon',
  published: 'Publié',
  sales_open: 'Ventes ouvertes',
  sales_closed: 'Ventes fermées',
  ongoing: 'En cours',
  completed: 'Terminé',
  cancelled: 'Annulé',
};

export const TICKET_STATUS_LABELS_FR: Record<string, string> = {
  valid: 'Valide',
  used: 'Déjà utilisé',
  cancelled: 'Annulé',
  refunded: 'Remboursé',
};

export const SCAN_STATUS_LABELS_FR: Record<string, string> = {
  valid: 'Billet valide — entrée autorisée',
  already_used: 'Billet déjà utilisé',
  invalid: 'Billet invalide',
  cancelled: 'Billet annulé',
  refunded: 'Billet remboursé',
  expired: 'Billet expiré',
  event_not_started: "L'événement n'a pas encore commencé",
  event_ended: "L'événement est terminé",
};

export const ORDER_STATUSES = {
  PENDING: 'pending' as const,
  CONFIRMED: 'confirmed' as const,
  CANCELLED: 'cancelled' as const,
  REFUNDED: 'refunded' as const,
  PARTIALLY_REFUNDED: 'partially_refunded' as const,
} as const;

export const PAYMENT_STATUSES = {
  PENDING: 'pending' as const,
  PROCESSING: 'processing' as const,
  SUCCEEDED: 'succeeded' as const,
  FAILED: 'failed' as const,
  CANCELLED: 'cancelled' as const,
  REFUNDED: 'refunded' as const,
} as const;

export const TICKET_STATUSES = {
  VALID: 'valid' as const,
  USED: 'used' as const,
  CANCELLED: 'cancelled' as const,
  REFUNDED: 'refunded' as const,
} as const;

export const SCAN_STATUSES = {
  VALID: 'valid' as const,
  ALREADY_USED: 'already_used' as const,
  INVALID: 'invalid' as const,
  EXPIRED: 'expired' as const,
  EVENT_NOT_STARTED: 'event_not_started' as const,
  EVENT_ENDED: 'event_ended' as const,
} as const;

// ============================================
// Paiements
// ============================================

export const PAYMENT_PROVIDERS = {
  ORANGE_MONEY: 'orange_money' as const,
  MTN_MOMO: 'mtn_momo' as const,
} as const;

export const PAYMENT_PROVIDER_LABELS = {
  [PAYMENT_PROVIDERS.ORANGE_MONEY]: 'Orange Money',
  [PAYMENT_PROVIDERS.MTN_MOMO]: 'MTN Mobile Money',
} as const;

export const PAYMENT_WEBHOOK_TIMEOUT_MS = 30_000;
export const PAYMENT_MAX_RETRIES = 3;
export const PAYMENT_RETRY_DELAY_MS = 1_000;

// ============================================
// Notifications
// ============================================

export const NOTIFICATION_TYPES = {
  TICKET_PURCHASE: 'ticket_purchase' as const,
  TICKET_REFUND: 'ticket_refund' as const,
  EVENT_REMINDER: 'event_reminder' as const,
  PAYMENT_FAILED: 'payment_failed' as const,
  SCAN_ALERT: 'scan_alert' as const,
  SYSTEM: 'system' as const,
} as const;

export const NOTIFICATION_CHANNELS = {
  EMAIL: 'email' as const,
  WHATSAPP: 'whatsapp' as const,
  PUSH: 'push' as const,
  IN_APP: 'in_app' as const,
} as const;

export const NOTIFICATION_TEMPLATES = {
  [NOTIFICATION_TYPES.TICKET_PURCHASE]: {
    email: 'ticket-purchase-confirmation',
    whatsapp: 'ticket-purchase-confirmation',
  },
  [NOTIFICATION_TYPES.TICKET_REFUND]: {
    email: 'ticket-refund-confirmation',
    whatsapp: 'ticket-refund-confirmation',
  },
  [NOTIFICATION_TYPES.EVENT_REMINDER]: {
    email: 'event-reminder',
    whatsapp: 'event-reminder',
  },
  [NOTIFICATION_TYPES.PAYMENT_FAILED]: {
    email: 'payment-failed',
    whatsapp: 'payment-failed',
  },
} as const;

// ============================================
// Ledger / Comptabilité
// ============================================

export const LEDGER_ENTRY_TYPES = {
  TICKET_SALE: 'ticket_sale' as const,
  FEE_COLLECTION: 'fee_collection' as const,
  COMMISSION_COLLECTION: 'commission_collection' as const,
  REFUND: 'refund' as const,
  PAYOUT: 'payout' as const,
  ADJUSTMENT: 'adjustment' as const,
} as const;

export const LEDGER_BENEFICIARIES = {
  BILLETTERIE: 'billetterie' as const,
  ORGANIZER: 'organizer' as const,
  CARBONE: 'carbone' as const,
} as const;

// ============================================
// QR Code
// ============================================

export const QR_CODE_VERSION = 1;
export const QR_CODE_ERROR_CORRECTION = 'M'; // Medium ~15%
export const QR_CODE_MODULE_SIZE = 4; // pixels
export const QR_CODE_MARGIN = 2;

// ============================================
// Messages d'erreur standardisés
// ============================================

export const ERROR_MESSAGES = {
  // Auth
  UNAUTHORIZED: 'Non authentifié',
  FORBIDDEN: 'Accès refusé - permissions insuffisantes',
  INVALID_CREDENTIALS: 'Identifiants invalides',
  TOKEN_EXPIRED: 'Session expirée, veuillez vous reconnecter',

  // Validation
  VALIDATION_FAILED: 'Données invalides',
  INVALID_UUID: 'Identifiant invalide',
  INVALID_AMOUNT: 'Montant invalide',
  INVALID_DATE: 'Date invalide',
  INVALID_EMAIL: 'Email invalide',
  INVALID_PHONE: 'Numéro de téléphone invalide',

  // Événements
  EVENT_NOT_FOUND: 'Événement introuvable',
  EVENT_NOT_PUBLISHED: 'Événement non publié',
  EVENT_SALES_CLOSED: 'Les ventes sont fermées pour cet événement',
  EVENT_SALES_NOT_STARTED: 'Les ventes n\'ont pas encore commencé',
  EVENT_CANCELLED: 'Cet événement a été annulé',
  EVENT_COMPLETED: 'Cet événement est terminé',

  // Billets
  TICKET_CATEGORY_NOT_FOUND: 'Catégorie de billet introuvable',
  TICKET_CATEGORY_INACTIVE: 'Cette catégorie de billet n\'est plus disponible',
  INSUFFICIENT_STOCK: 'Stock insuffisant',
  MAX_PER_ORDER_EXCEEDED: 'Nombre maximum de billets par commande dépassé',
  TICKET_NOT_FOUND: 'Billet introuvable',
  TICKET_ALREADY_USED: 'Ce billet a déjà été utilisé',
  TICKET_INVALID: 'Billet invalide',
  TICKET_EXPIRED: 'Billet expiré',
  TICKET_CANCELLED: 'Ce billet a été annulé',
  TICKET_REFUNDED: 'Ce billet a été remboursé',

  // Commandes
  ORDER_NOT_FOUND: 'Commande introuvable',
  ORDER_ALREADY_CONFIRMED: 'Commande déjà confirmée',
  ORDER_ALREADY_CANCELLED: 'Commande déjà annulée',
  ORDER_CANNOT_BE_CANCELLED: 'Cette commande ne peut pas être annulée',
  IDEMPOTENCY_KEY_CONFLICT: 'Une commande avec cette clé existe déjà',

  // Paiements
  PAYMENT_NOT_FOUND: 'Paiement introuvable',
  PAYMENT_ALREADY_PROCESSED: 'Paiement déjà traité',
  PAYMENT_FAILED: 'Le paiement a échoué',
  PAYMENT_PROVIDER_ERROR: 'Erreur du fournisseur de paiement',
  WEBHOOK_SIGNATURE_INVALID: 'Signature de webhook invalide',
  WEBHOOK_IDEMPOTENCY_CONFLICT: 'Webhook déjà traité',

  // Permissions
  CANNOT_MANAGE_EVENT: 'Vous ne pouvez pas gérer cet événement',
  CANNOT_VIEW_FINANCES: 'Vous n\'avez pas accès aux finances',
  CANNOT_MANAGE_REFUNDS: 'Vous n\'avez pas les droits pour gérer les remboursements',
  CANNOT_MANAGE_ASSOCIATES: 'Vous ne pouvez pas gérer les associés',

  // Scans
  SCAN_FAILED: 'Échec du scan',
  SCAN_RATE_LIMITED: 'Trop de scans, veuillez patienter',
  CONCURRENT_SCAN_DETECTED: 'Scan concurrent détecté, réessayez',

  // Générique
  INTERNAL_ERROR: 'Erreur interne du serveur',
  SERVICE_UNAVAILABLE: 'Service temporairement indisponible',
  RATE_LIMITED: 'Trop de requêtes, veuillez patienter',
  NOT_IMPLEMENTED: 'Fonctionnalité non implémentée',
} as const;

// ============================================
// Codes d'erreur pour API
// ============================================

export const ERROR_CODES = {
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  WEBHOOK_ERROR: 'WEBHOOK_ERROR',
  SCAN_ERROR: 'SCAN_ERROR',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  IDEMPOTENCY_CONFLICT: 'IDEMPOTENCY_CONFLICT',
  STOCK_EXHAUSTED: 'STOCK_EXHAUSTED',
} as const;

// ============================================
// Feature flags (préparation)
// ============================================

export const FEATURE_FLAGS = {
  WHATSAPP_NOTIFICATIONS: 'whatsapp_notifications',
  EMAIL_NOTIFICATIONS: 'email_notifications',
  REFUNDS_ENABLED: 'refunds_enabled',
  DONATION_TICKETS: 'donation_tickets',
  WAITLIST: 'waitlist',
  ANALYTICS_DASHBOARD: 'analytics_dashboard',
} as const;

// ============================================
// Regex utiles
// ============================================

export const REGEX = {
  UUID_V4: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  E164_PHONE: /^\+[1-9]\d{1,14}$/,
  ISO_CURRENCY: /^[A-Z]{3}$/,
  SLUG: /^[a-z0-9-]+$/,
  ALPHANUMERIC: /^[a-zA-Z0-9]+$/,
} as const;