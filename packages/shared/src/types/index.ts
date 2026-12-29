/**
 * Types partagés entre web, mobile et backend
 * Source de vérité unique pour les modèles de données
 */

/** Rôles utilisateurs */
export type UserRole = 'owner' | 'associate' | 'controller' | 'customer';

/** Statuts d'événement */
export type EventStatus = 'draft' | 'published' | 'sales_open' | 'sales_closed' | 'ongoing' | 'completed' | 'cancelled';

/** Types de billet */
export type TicketType = 'free' | 'paid' | 'donation';

/** Statuts de commande */
export type OrderStatus = 'pending' | 'confirmed' | 'cancelled' | 'refunded' | 'partially_refunded';

/** Statuts de paiement */
export type PaymentStatus = 'pending' | 'processing' | 'succeeded' | 'failed' | 'cancelled' | 'refunded';

/** Opérateurs de paiement mobile */
export type PaymentProvider = 'orange_money' | 'mtn_momo';

/** Statuts de scan billet */
export type TicketScanStatus = 'valid' | 'already_used' | 'invalid' | 'expired' | 'event_not_started' | 'event_ended';

/** Types de commission */
export type CommissionType = 'ticket_price_share' | 'fees_share';

/** Bénéficiaires pour le partage du prix des billets */
export type TicketPriceBeneficiary = 'billetterie' | 'organizer';

/** Bénéficiaires pour le partage des frais/commissions */
export type FeesBeneficiary = 'carbone' | 'billetterie';

/** Utilisateur */
export interface User {
  id: string;
  email: string;
  role: UserRole;
  full_name?: string;
  phone?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

/** Événement */
export interface Event {
  id: string;
  organizer_id: string;
  name: string;
  description?: string;
  category: string;
  venue_name?: string;
  venue_address?: string;
  start_at: string;
  end_at: string;
  sales_start_at?: string;
  sales_end_at?: string;
  status: EventStatus;
  is_public: boolean;
  cover_image_url?: string;
  max_tickets_per_order?: number;
  created_at: string;
  updated_at: string;
}

/** Catégorie de billet (tarif) */
export interface TicketCategory {
  id: string;
  event_id: string;
  name: string;
  description?: string;
  type: TicketType;
  price: number; // en centimes (entier)
  currency: string;
  stock_total: number | null; // null = illimité
  stock_sold: number;
  max_per_order?: number;
  sales_start_at?: string;
  sales_end_at?: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Commande */
export interface Order {
  id: string;
  event_id: string;
  user_id: string;
  customer_email: string;
  customer_phone?: string;
  customer_name?: string;
  status: OrderStatus;
  subtotal_tickets: number; // en centimes
  fees_fixed: number; // en centimes
  commission_rate_bps: number; // basis points (ex: 500 = 5%)
  commission_amount: number; // en centimes
  total_amount: number; // en centimes
  currency: string;
  idempotency_key: string;
  metadata?: Record<string, unknown>;
  confirmed_at?: string;
  cancelled_at?: string;
  created_at: string;
  updated_at: string;
}

/** Ligne de commande */
export interface OrderLine {
  id: string;
  order_id: string;
  ticket_category_id: string;
  quantity: number;
  unit_price: number; // en centimes
  total_price: number; // en centimes
  created_at: string;
}

/** Paiement */
export interface Payment {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  provider_transaction_id: string;
  provider_reference?: string;
  amount: number; // en centimes
  currency: string;
  status: PaymentStatus;
  raw_webhook_payload?: Record<string, unknown>;
  processed_at?: string;
  created_at: string;
  updated_at: string;
}

/** Billet émis */
export interface Ticket {
  id: string;
  order_id: string;
  order_line_id: string;
  ticket_category_id: string;
  event_id: string;
  unique_code: string; // code unique pour QR
  qr_code_payload: string; // payload complet du QR
  qr_code_image_url?: string;
  status: 'valid' | 'used' | 'cancelled' | 'refunded';
  used_at?: string;
  scanned_by?: string; // user_id du contrôleur
  created_at: string;
  updated_at: string;
}

/** Résultat de scan */
export interface ScanResult {
  status: TicketScanStatus;
  ticket?: Pick<Ticket, 'id' | 'unique_code' | 'event_id' | 'ticket_category_id'>;
  event_name?: string;
  category_name?: string;
  scanned_at: string;
}

/** Commission configurée par événement */
export interface EventCommission {
  event_id: string;
  // Partage prix billets
  ticket_price_share_billetterie_bps: number; // basis points
  ticket_price_share_organizer_bps: number;
  // Partage frais/commissions
  fees_share_carbone_bps: number;
  fees_share_billetterie_bps: number;
  // Commission client (sur sous-total billets uniquement)
  client_commission_rate_bps: number;
  // Frais fixes par commande
  fixed_fees_per_order: number; // en centimes
  currency: string;
  created_at: string;
  updated_at: string;
}

/** Règle de permission pour les associés */
export interface AssociatePermission {
  id: string;
  associate_id: string;
  can_manage_events: boolean;
  can_manage_tickets: boolean;
  can_view_finances: boolean;
  can_manage_refunds: boolean;
  can_manage_associates: boolean;
  can_view_analytics: boolean;
  created_at: string;
  updated_at: string;
}

/** Entrée de ledger comptable */
export interface LedgerEntry {
  id: string;
  event_id: string;
  order_id?: string;
  payment_id?: string;
  entry_type: 'ticket_sale' | 'fee_collection' | 'commission_collection' | 'refund' | 'payout' | 'adjustment';
  beneficiary: TicketPriceBeneficiary | FeesBeneficiary | 'carbone';
  amount: number; // en centimes (positif = crédit, négatif = débit)
  currency: string;
  description: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

/** Notification */
export interface Notification {
  id: string;
  user_id: string;
  type: 'ticket_purchase' | 'ticket_refund' | 'event_reminder' | 'payment_failed' | 'scan_alert' | 'system';
  channel: 'email' | 'whatsapp' | 'push' | 'in_app';
  subject?: string;
  content: string;
  status: 'pending' | 'sent' | 'failed' | 'delivered';
  sent_at?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}