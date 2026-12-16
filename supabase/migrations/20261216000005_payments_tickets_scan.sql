-- Sandbox payment confirmation, ticket issuance and atomic scan validation.
-- Real provider webhooks will replace confirm_payment_mock in production.

-- Scan history table.
create table if not exists public.ticket_scans (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  scanner_id uuid references public.profiles (id) on delete set null,
  result text not null check (result in ('valid','already_used','invalid','cancelled','refunded','expired','event_not_started','event_ended')),
  scanned_at timestamptz not null default now(),
  metadata jsonb
);
create index if not exists idx_ticket_scans_ticket on public.ticket_scans (ticket_id, scanned_at desc);

alter table public.ticket_scans enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename='ticket_scans' and policyname='ticket_scans_select') then
    create policy ticket_scans_select on public.ticket_scans
      for select using (
        public.current_user_role() = 'owner'
        or public.current_user_role() = 'controller'
        or public.associate_has('can_manage_tickets')
      );
  end if;
  if not exists (select 1 from pg_policies where tablename='ticket_scans' and policyname='ticket_scans_insert') then
    create policy ticket_scans_insert on public.ticket_scans
      for insert with check (auth.uid() is not null);
  end if;
end;
$$;

-- Mock payment confirmation (sandbox only).
create or replace function public.confirm_payment_mock(
  p_order_id uuid,
  p_provider text default 'orange_money'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment_id uuid;
  v_existing_payment uuid;
  v_line record;
  v_i integer;
  v_code text;
  v_tp_billetterie bigint;
  v_tp_organizer bigint;
  v_fs_carbone bigint;
  v_fs_billetterie bigint;
  v_comm public.event_commissions%rowtype;
  v_fees_total bigint;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  -- Already confirmed: idempotent.
  select id into v_existing_payment from public.payments
  where order_id = p_order_id and status = 'succeeded';
  if v_existing_payment is not null then
    return v_existing_payment;
  end if;

  if v_order.status not in ('pending') then
    raise exception 'ORDER_NOT_PAYABLE';
  end if;

  insert into public.payments (order_id, provider, provider_transaction_id, amount, currency, status, processed_at)
  values (p_order_id, p_provider, 'mock_' || p_order_id::text, v_order.total_amount, v_order.currency, 'succeeded', now())
  returning id into v_payment_id;

  update public.orders
     set status = 'confirmed', confirmed_at = now(), updated_at = now()
   where id = p_order_id;

  -- Issue tickets.
  for v_line in
    select ol.id as order_line_id, ol.ticket_category_id, ol.quantity, ol.unit_price
    from public.order_lines ol
    where ol.order_id = p_order_id
  loop
    for v_i in 1..v_line.quantity loop
      v_code := encode(gen_random_bytes(16), 'hex');
      insert into public.tickets (
        order_id, order_line_id, ticket_category_id, event_id,
        unique_code, qr_code_payload, status
      ) values (
        p_order_id, v_line.order_line_id, v_line.ticket_category_id, v_order.event_id,
        v_code, v_code, 'valid'
      );
    end loop;
  end loop;

  -- Ledger entries.
  select * into v_comm from public.event_commissions where event_id = v_order.event_id;
  if v_comm.event_id is not null then
    v_tp_billetterie := (v_order.subtotal_tickets * v_comm.ticket_price_share_billetterie_bps) / 10000;
    v_tp_organizer := v_order.subtotal_tickets - v_tp_billetterie;
    v_fees_total := v_order.fees_fixed + v_order.commission_amount;
    v_fs_carbone := (v_fees_total * v_comm.fees_share_carbone_bps) / 10000;
    v_fs_billetterie := v_fees_total - v_fs_carbone;

    insert into public.ledger_entries (event_id, order_id, payment_id, entry_type, beneficiary, amount, currency, description)
    values
      (v_order.event_id, p_order_id, v_payment_id, 'ticket_sale', 'billetterie', v_tp_billetterie, v_order.currency, 'Part billetterie prix billets'),
      (v_order.event_id, p_order_id, v_payment_id, 'ticket_sale', 'organizer', v_tp_organizer, v_order.currency, 'Part organisateur prix billets'),
      (v_order.event_id, p_order_id, v_payment_id, 'fee_collection', 'carbone', v_fs_carbone, v_order.currency, 'Part CARBONE frais/commission'),
      (v_order.event_id, p_order_id, v_payment_id, 'commission_collection', 'billetterie', v_fs_billetterie, v_order.currency, 'Part billetterie frais/commission');
  end if;

  -- Notification (in-app) best effort.
  insert into public.notifications (user_id, type, channel, content, status)
  values (v_order.user_id, 'ticket_purchase', 'in_app', 'Paiement confirmé, billets disponibles.', 'pending');

  return v_payment_id;
end;
$$;

-- Atomic scan validation.
create or replace function public.validate_ticket_scan(
  p_qr_payload text,
  p_scanner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket public.tickets%rowtype;
  v_event public.events%rowtype;
  v_category public.ticket_categories%rowtype;
  v_updated integer;
  v_result text;
begin
  select * into v_ticket from public.tickets where unique_code = p_qr_payload or qr_code_payload = p_qr_payload;
  if v_ticket.id is null then
    insert into public.ticket_scans (ticket_id, scanner_id, result)
    values (null, p_scanner_id, 'invalid') on conflict do nothing;
    return jsonb_build_object('status', 'invalid', 'scanned_at', now());
  end if;

  select * into v_event from public.events where id = v_ticket.event_id;
  select * into v_category from public.ticket_categories where id = v_ticket.ticket_category_id;

  if v_ticket.status = 'used' then
    v_result := 'already_used';
  elsif v_ticket.status in ('cancelled', 'refunded') then
    v_result := v_ticket.status; -- cancelled/refunded
  elsif v_event.start_at is not null and now() < v_event.start_at then
    v_result := 'event_not_started';
  elsif v_event.end_at is not null and now() > v_event.end_at then
    v_result := 'event_ended';
  else
    -- Atomic consume.
    update public.tickets
       set status = 'used', used_at = now(), scanned_by = p_scanner_id, updated_at = now()
     where id = v_ticket.id and status = 'valid';
    get diagnostics v_updated = row_count;
    if v_updated = 1 then
      v_result := 'valid';
    else
      v_result := 'already_used';
    end if;
  end if;

  insert into public.ticket_scans (ticket_id, scanner_id, result)
  values (v_ticket.id, p_scanner_id, v_result);

  return jsonb_build_object(
    'status', v_result,
    'ticket', jsonb_build_object(
      'id', v_ticket.id,
      'unique_code', v_ticket.unique_code,
      'event_id', v_ticket.event_id,
      'ticket_category_id', v_ticket.ticket_category_id
    ),
    'event_name', v_event.name,
    'category_name', v_category.name,
    'scanned_at', now()
  );
end;
$$;

-- ticket_scans FK allows null ticket? adjust: ticket_id nullable.
alter table public.ticket_scans alter column ticket_id drop not null;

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

grant execute on function public.confirm_payment_mock(uuid, text) to authenticated, anon;
grant execute on function public.validate_ticket_scan(text, uuid) to authenticated, anon;
grant select, insert on public.ticket_scans to authenticated, anon;
