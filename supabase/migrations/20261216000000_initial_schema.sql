-- Initial relational schema for Billetterie CARBONE
-- Applies to an empty PostgreSQL database (Supabase or ephemeral CI instance).

create extension if not exists pgcrypto;

-- Bootstrap auth.users for non-Supabase (ephemeral CI) databases.
-- On Supabase this table already exists and is left untouched.
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid()
);

-- ============================================
-- Profiles (linked to Supabase Auth users)
-- ============================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'associate', 'controller')),
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

-- ============================================
-- Events
-- ============================================

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 200),
  description text check (description is null or char_length(description) <= 5000),
  category text not null check (char_length(category) between 1 and 100),
  venue_name text check (venue_name is null or char_length(venue_name) <= 200),
  venue_address text check (venue_address is null or char_length(venue_address) <= 500),
  start_at timestamptz not null,
  end_at timestamptz not null,
  sales_start_at timestamptz,
  sales_end_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published','sales_open','sales_closed','ongoing','completed','cancelled')),
  is_public boolean not null default true,
  cover_image_url text,
  max_tickets_per_order integer check (max_tickets_per_order is null or max_tickets_per_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_dates_valid check (end_at > start_at),
  constraint events_sales_window_valid check (
    sales_start_at is null or sales_end_at is null or sales_end_at >= sales_start_at
  )
);

create index if not exists idx_events_organizer on public.events (organizer_id);
create index if not exists idx_events_status on public.events (status);
create index if not exists idx_events_start_at on public.events (start_at);

-- ============================================
-- Ticket categories (tarifs / stock)
-- ============================================

create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  description text check (description is null or char_length(description) <= 2000),
  type text not null check (type in ('free','paid','donation')),
  price bigint not null check (price >= 0),
  currency text not null check (char_length(currency) = 3),
  stock_total integer check (stock_total is null or stock_total > 0),
  stock_sold integer not null default 0 check (stock_sold >= 0),
  max_per_order integer check (max_per_order is null or max_per_order > 0),
  sales_start_at timestamptz,
  sales_end_at timestamptz,
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ticket_categories_stock_consistent check (stock_total is null or stock_sold <= stock_total),
  constraint ticket_categories_sales_window_valid check (
    sales_start_at is null or sales_end_at is null or sales_end_at >= sales_start_at
  )
);

create index if not exists idx_ticket_categories_event on public.ticket_categories (event_id);
create index if not exists idx_ticket_categories_active on public.ticket_categories (is_active);

-- ============================================
-- Event commission agreements
-- ============================================

create table if not exists public.event_commissions (
  event_id uuid primary key references public.events (id) on delete cascade,
  ticket_price_share_billetterie_bps integer not null check (ticket_price_share_billetterie_bps between 0 and 10000),
  ticket_price_share_organizer_bps integer not null check (ticket_price_share_organizer_bps between 0 and 10000),
  fees_share_carbone_bps integer not null check (fees_share_carbone_bps between 0 and 10000),
  fees_share_billetterie_bps integer not null check (fees_share_billetterie_bps between 0 and 10000),
  client_commission_rate_bps integer not null check (client_commission_rate_bps between 0 and 10000),
  fixed_fees_per_order bigint not null check (fixed_fees_per_order >= 0),
  currency text not null check (char_length(currency) = 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_commissions_ticket_shares_sum check (
    ticket_price_share_billetterie_bps + ticket_price_share_organizer_bps = 10000
  ),
  constraint event_commissions_fees_shares_sum check (
    fees_share_carbone_bps + fees_share_billetterie_bps = 10000
  )
);

-- ============================================
-- Associate permissions
-- ============================================

create table if not exists public.associate_permissions (
  id uuid primary key default gen_random_uuid(),
  associate_id uuid not null unique references public.profiles (id) on delete cascade,
  can_manage_events boolean not null default false,
  can_manage_tickets boolean not null default false,
  can_view_finances boolean not null default false,
  can_manage_refunds boolean not null default false,
  can_manage_associates boolean not null default false,
  can_view_analytics boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================
-- Orders
-- ============================================

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  customer_email text not null,
  customer_phone text,
  customer_name text,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','refunded','partially_refunded')),
  subtotal_tickets bigint not null check (subtotal_tickets >= 0),
  fees_fixed bigint not null check (fees_fixed >= 0),
  commission_rate_bps integer not null check (commission_rate_bps between 0 and 10000),
  commission_amount bigint not null check (commission_amount >= 0),
  total_amount bigint not null check (total_amount >= 0),
  currency text not null check (char_length(currency) = 3),
  idempotency_key text not null unique,
  metadata jsonb,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_total_consistent check (
    total_amount = subtotal_tickets + fees_fixed + commission_amount
  )
);

create index if not exists idx_orders_event on public.orders (event_id);
create index if not exists idx_orders_user on public.orders (user_id);
create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_orders_idempotency on public.orders (idempotency_key);

-- ============================================
-- Order lines
-- ============================================

create table if not exists public.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  ticket_category_id uuid not null references public.ticket_categories (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price >= 0),
  total_price bigint not null check (total_price >= 0),
  created_at timestamptz not null default now(),
  constraint order_lines_total_consistent check (total_price = quantity * unit_price)
);

create index if not exists idx_order_lines_order on public.order_lines (order_id);
create index if not exists idx_order_lines_category on public.order_lines (ticket_category_id);

-- ============================================
-- Payments
-- ============================================

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  provider text not null check (provider in ('orange_money','mtn_momo')),
  provider_transaction_id text not null,
  provider_reference text,
  amount bigint not null check (amount >= 0),
  currency text not null check (char_length(currency) = 3),
  status text not null default 'pending' check (status in ('pending','processing','succeeded','failed','cancelled','refunded')),
  raw_webhook_payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_provider_transaction_unique unique (provider, provider_transaction_id)
);

create index if not exists idx_payments_order on public.payments (order_id);
create index if not exists idx_payments_status on public.payments (status);

-- ============================================
-- Tickets
-- ============================================

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  order_line_id uuid not null references public.order_lines (id) on delete restrict,
  ticket_category_id uuid not null references public.ticket_categories (id) on delete restrict,
  event_id uuid not null references public.events (id) on delete restrict,
  unique_code text not null unique,
  qr_code_payload text not null,
  qr_code_image_url text,
  status text not null default 'valid' check (status in ('valid','used','cancelled','refunded')),
  used_at timestamptz,
  scanned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tickets_order on public.tickets (order_id);
create index if not exists idx_tickets_event on public.tickets (event_id);
create index if not exists idx_tickets_category on public.tickets (ticket_category_id);
create index if not exists idx_tickets_status on public.tickets (status);

-- ============================================
-- Stock reservations (temporary)
-- ============================================

create table if not exists public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete cascade,
  ticket_category_id uuid not null references public.ticket_categories (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'active' check (status in ('active','released','consumed','expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stock_reservations_category on public.stock_reservations (ticket_category_id);
create index if not exists idx_stock_reservations_expires on public.stock_reservations (expires_at);

-- ============================================
-- Ledger entries
-- ============================================

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  order_id uuid references public.orders (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  entry_type text not null check (entry_type in ('ticket_sale','fee_collection','commission_collection','refund','payout','adjustment')),
  beneficiary text not null,
  amount bigint not null,
  currency text not null check (char_length(currency) = 3),
  description text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ledger_event on public.ledger_entries (event_id);
create index if not exists idx_ledger_order on public.ledger_entries (order_id);
create index if not exists idx_ledger_payment on public.ledger_entries (payment_id);

-- ============================================
-- Refunds
-- ============================================

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  payment_id uuid references public.payments (id) on delete set null,
  amount bigint not null check (amount >= 0),
  currency text not null check (char_length(currency) = 3),
  reason text,
  status text not null default 'pending' check (status in ('pending','succeeded','failed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_refunds_order on public.refunds (order_id);

-- ============================================
-- Notifications
-- ============================================

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('ticket_purchase','ticket_refund','event_reminder','payment_failed','scan_alert','system')),
  channel text not null check (channel in ('email','whatsapp','push','in_app')),
  subject text,
  content text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed','delivered')),
  sent_at timestamptz,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id);
create index if not exists idx_notifications_status on public.notifications (status);

-- ============================================
-- Audit log
-- ============================================

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_actor on public.audit_logs (actor_id);
create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

-- ============================================
-- updated_at trigger helper
-- ============================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','events','ticket_categories','event_commissions','associate_permissions',
    'orders','payments','tickets','stock_reservations','refunds','notifications'
  ] loop
    execute format(
      'drop trigger if exists trg_%I_updated_at on public.%I; create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();',
      t, t, t, t
    );
  end loop;
end;
$$;
