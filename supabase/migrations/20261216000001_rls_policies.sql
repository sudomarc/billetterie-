-- Row Level Security and permission helpers for Billetterie CARBONE.
-- Run after 20261216000000_initial_schema.sql.

-- Ensure auth.uid() exists for ephemeral CI databases.
-- On Supabase it is already provided by the auth schema and is left untouched.
do $$
begin
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth' and p.proname = 'uid'
  ) then
    execute $fn$
      create function auth.uid()
      returns uuid
      language sql
      stable
      as $body$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $body$
    $fn$;
  end if;
end;
$$;

-- Helper: current user role from the trusted profiles table.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
$$;

-- Helper: associate permission check.
create or replace function public.associate_has(permission_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  allowed boolean;
begin
  if public.current_user_role() = 'owner' then
    return true;
  end if;

  if public.current_user_role() <> 'associate' then
    return false;
  end if;

  execute format(
    'select %I from public.associate_permissions where associate_id = $1',
    permission_name
  ) into allowed using auth.uid();

  return coalesce(allowed, false);
end;
$$;

-- Enable RLS everywhere.
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.event_commissions enable row level security;
alter table public.associate_permissions enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.stock_reservations enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.refunds enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- ============================================
-- profiles
-- ============================================

create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.current_user_role() = 'owner');

create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid());

create policy profiles_update on public.profiles
  for update using (id = auth.uid() or public.current_user_role() = 'owner')
  with check (id = auth.uid() or public.current_user_role() = 'owner');

-- ============================================
-- events
-- ============================================

create policy events_select on public.events
  for select using (is_public = true or auth.uid() is not null);

create policy events_insert on public.events
  for insert with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_events')
  );

create policy events_update on public.events
  for update using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_events')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_events')
  );

create policy events_delete on public.events
  for delete using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_events')
  );

-- ============================================
-- ticket_categories
-- ============================================

create policy ticket_categories_select on public.ticket_categories
  for select using (
    exists (
      select 1 from public.events e
      where e.id = ticket_categories.event_id
        and (e.is_public = true or auth.uid() is not null)
    )
  );

create policy ticket_categories_modify on public.ticket_categories
  for all using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  );

-- ============================================
-- event_commissions
-- ============================================

create policy event_commissions_select on public.event_commissions
  for select using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

create policy event_commissions_modify on public.event_commissions
  for all using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

-- ============================================
-- associate_permissions
-- ============================================

create policy associate_permissions_select on public.associate_permissions
  for select using (
    associate_id = auth.uid()
    or public.current_user_role() = 'owner'
  );

create policy associate_permissions_modify on public.associate_permissions
  for all using (public.current_user_role() = 'owner')
  with check (public.current_user_role() = 'owner');

-- ============================================
-- orders
-- ============================================

create policy orders_select on public.orders
  for select using (
    user_id = auth.uid()
    or public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

create policy orders_insert on public.orders
  for insert with check (
    user_id = auth.uid()
    or public.current_user_role() = 'owner'
  );

create policy orders_update on public.orders
  for update using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_refunds')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_refunds')
  );

-- ============================================
-- order_lines
-- ============================================

create policy order_lines_select on public.order_lines
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_lines.order_id
        and (
          o.user_id = auth.uid()
          or public.current_user_role() = 'owner'
          or public.associate_has('can_view_finances')
        )
    )
  );

create policy order_lines_insert on public.order_lines
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_lines.order_id
        and (o.user_id = auth.uid() or public.current_user_role() = 'owner')
    )
  );

-- ============================================
-- payments
-- ============================================

create policy payments_select on public.payments
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = payments.order_id
        and (
          o.user_id = auth.uid()
          or public.current_user_role() = 'owner'
          or public.associate_has('can_view_finances')
        )
    )
  );

create policy payments_modify on public.payments
  for all using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

-- ============================================
-- tickets
-- ============================================

create policy tickets_select on public.tickets
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = tickets.order_id and o.user_id = auth.uid()
    )
    or public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
    or public.current_user_role() = 'controller'
  );

create policy tickets_modify on public.tickets
  for update using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
    or public.current_user_role() = 'controller'
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
    or public.current_user_role() = 'controller'
  );

create policy tickets_insert on public.tickets
  for insert with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  );

-- ============================================
-- stock_reservations
-- ============================================

create policy stock_reservations_modify on public.stock_reservations
  for all using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  );

create policy stock_reservations_select on public.stock_reservations
  for select using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  );

-- ============================================
-- ledger_entries
-- ============================================

create policy ledger_select on public.ledger_entries
  for select using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

create policy ledger_insert on public.ledger_entries
  for insert with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
  );

-- ============================================
-- refunds
-- ============================================

create policy refunds_select on public.refunds
  for select using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_view_finances')
    or public.associate_has('can_manage_refunds')
  );

create policy refunds_modify on public.refunds
  for all using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_refunds')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_refunds')
  );

-- ============================================
-- notifications
-- ============================================

create policy notifications_select on public.notifications
  for select using (
    user_id = auth.uid()
    or public.current_user_role() = 'owner'
  );

create policy notifications_insert on public.notifications
  for insert with check (
    public.current_user_role() = 'owner'
    or user_id = auth.uid()
  );

-- ============================================
-- audit_logs
-- ============================================

create policy audit_logs_select on public.audit_logs
  for select using (public.current_user_role() = 'owner');

create policy audit_logs_insert on public.audit_logs
  for insert with check (auth.uid() is not null);
