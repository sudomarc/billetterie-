-- Checkout: atomic order creation with stock reservation.
-- Depends on 20261216000000..000003.

-- Default commission agreement created with neutral (zero-fee) values.
-- Commercial rates must be configured explicitly before production use.
create or replace function public.ensure_event_commission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.event_commissions (
    event_id,
    ticket_price_share_billetterie_bps,
    ticket_price_share_organizer_bps,
    fees_share_carbone_bps,
    fees_share_billetterie_bps,
    client_commission_rate_bps,
    fixed_fees_per_order,
    currency
  ) values (
    new.id,
    0,
    10000,
    10000,
    0,
    0,
    0,
    'XOF'
  )
  on conflict (event_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_events_ensure_commission on public.events;
create trigger trg_events_ensure_commission
  after insert on public.events
  for each row
  execute function public.ensure_event_commission();

-- Backfill commissions for events created before this migration.
insert into public.event_commissions (
  event_id,
  ticket_price_share_billetterie_bps,
  ticket_price_share_organizer_bps,
  fees_share_carbone_bps,
  fees_share_billetterie_bps,
  client_commission_rate_bps,
  fixed_fees_per_order,
  currency
)
select e.id, 0, 10000, 10000, 0, 0, 0, 'XOF'
from public.events e
where not exists (select 1 from public.event_commissions c where c.event_id = e.id)
on conflict (event_id) do nothing;

-- Atomic order creation.
create or replace function public.create_order(
  p_event_id uuid,
  p_customer_email text,
  p_customer_phone text,
  p_customer_name text,
  p_lines jsonb,
  p_idempotency_key text,
  p_currency text default 'XOF'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_order_id uuid;
  v_existing uuid;
  v_event_status text;
  v_max_per_order integer;
  v_total_qty integer := 0;
  v_subtotal bigint := 0;
  v_fixed_fees bigint;
  v_commission_rate integer;
  v_commission bigint;
  v_total bigint;
  v_tp_billetterie integer;
  v_tp_organizer integer;
  v_fs_carbone integer;
  v_fs_billetterie integer;
  line record;
  v_cat public.ticket_categories%rowtype;
  v_qty integer;
  v_unit_price bigint;
begin
  -- Idempotence.
  select id into v_existing from public.orders where idempotency_key = p_idempotency_key;
  if v_existing is not null then
    return v_existing;
  end if;

  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select status, max_tickets_per_order
    into v_event_status, v_max_per_order
  from public.events
  where id = p_event_id
  for update;

  if v_event_status is null then
    raise exception 'EVENT_NOT_FOUND';
  end if;
  if v_event_status not in ('published', 'sales_open') then
    raise exception 'EVENT_NOT_SELLING';
  end if;

  select ticket_price_share_billetterie_bps,
         ticket_price_share_organizer_bps,
         fees_share_carbone_bps,
         fees_share_billetterie_bps,
         client_commission_rate_bps,
         fixed_fees_per_order
    into v_tp_billetterie, v_tp_organizer, v_fs_carbone, v_fs_billetterie,
         v_commission_rate, v_fixed_fees
  from public.event_commissions
  where event_id = p_event_id;

  if v_commission_rate is null then
    raise exception 'COMMISSION_NOT_CONFIGURED';
  end if;

  -- Validate and lock categories; compute subtotal.
  for line in select * from jsonb_to_recordset(p_lines) as x(ticket_category_id uuid, quantity integer)
  loop
    v_qty := line.quantity;
    if v_qty is null or v_qty <= 0 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select * into v_cat
    from public.ticket_categories
    where id = line.ticket_category_id and event_id = p_event_id
    for update;

    if v_cat.id is null then
      raise exception 'CATEGORY_NOT_FOUND';
    end if;
    if not v_cat.is_active then
      raise exception 'CATEGORY_INACTIVE';
    end if;
    if v_cat.sales_start_at is not null and now() < v_cat.sales_start_at then
      raise exception 'SALES_NOT_STARTED';
    end if;
    if v_cat.sales_end_at is not null and now() > v_cat.sales_end_at then
      raise exception 'SALES_ENDED';
    end if;
    if v_cat.stock_total is not null and (v_cat.stock_sold + v_qty) > v_cat.stock_total then
      raise exception 'INSUFFICIENT_STOCK';
    end if;

    v_unit_price := v_cat.price;
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_total_qty := v_total_qty + v_qty;
  end loop;

  if v_max_per_order is not null and v_total_qty > v_max_per_order then
    raise exception 'MAX_PER_ORDER_EXCEEDED';
  end if;

  v_commission := (v_subtotal * v_commission_rate) / 10000;
  v_total := v_subtotal + v_fixed_fees + v_commission;

  insert into public.orders (
    event_id, user_id, customer_email, customer_phone, customer_name,
    status, subtotal_tickets, fees_fixed, commission_rate_bps, commission_amount,
    total_amount, currency, idempotency_key
  ) values (
    p_event_id, v_user_id, p_customer_email, p_customer_phone, p_customer_name,
    'pending', v_subtotal, v_fixed_fees, v_commission_rate, v_commission,
    v_total, p_currency, p_idempotency_key
  ) returning id into v_order_id;

  -- Insert lines, reserve stock, create reservations.
  for line in select * from jsonb_to_recordset(p_lines) as x(ticket_category_id uuid, quantity integer)
  loop
    v_qty := line.quantity;

    select price into v_unit_price
    from public.ticket_categories
    where id = line.ticket_category_id;

    insert into public.order_lines (order_id, ticket_category_id, quantity, unit_price, total_price)
    values (v_order_id, line.ticket_category_id, v_qty, v_unit_price, v_unit_price * v_qty);

    update public.ticket_categories
       set stock_sold = stock_sold + v_qty,
           updated_at = now()
     where id = line.ticket_category_id;

    insert into public.stock_reservations (order_id, ticket_category_id, quantity, expires_at)
    values (v_order_id, line.ticket_category_id, v_qty, now() + interval '15 minutes');
  end loop;

  return v_order_id;
end;
$$;

-- Release expired reservations and restore stock.
create or replace function public.release_expired_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  r record;
begin
  for r in
    select id, ticket_category_id, quantity
    from public.stock_reservations
    where status = 'active' and expires_at < now()
    for update
  loop
    update public.ticket_categories
       set stock_sold = greatest(0, stock_sold - r.quantity),
           updated_at = now()
     where id = r.ticket_category_id;

    update public.stock_reservations
       set status = 'expired', updated_at = now()
     where id = r.id;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Cancel an order and release its active reservations.
create or replace function public.cancel_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if not exists (select 1 from public.orders where id = p_order_id) then
    return false;
  end if;

  for r in
    select id, ticket_category_id, quantity
    from public.stock_reservations
    where order_id = p_order_id and status = 'active'
    for update
  loop
    update public.ticket_categories
       set stock_sold = greatest(0, stock_sold - r.quantity),
           updated_at = now()
     where id = r.ticket_category_id;

    update public.stock_reservations
       set status = 'released', updated_at = now()
     where id = r.id;
  end loop;

  update public.orders
     set status = 'cancelled', cancelled_at = now(), updated_at = now()
   where id = p_order_id and status = 'pending';

  return true;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon;
  end if;
end;
$$;

grant execute on function public.create_order(uuid, text, text, text, jsonb, text, text) to authenticated, anon;
grant execute on function public.cancel_order(uuid) to authenticated, anon;
grant execute on function public.release_expired_reservations() to authenticated, anon;
