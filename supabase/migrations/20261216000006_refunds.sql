-- Refunds: manual/audited refund flow with ticket invalidation.

create or replace function public.refund_order(
  p_order_id uuid,
  p_amount bigint,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    return false;
  end if;

  update public.orders
     set status = case when p_amount >= v_order.total_amount then 'refunded' else 'partially_refunded' end,
         updated_at = now()
   where id = p_order_id;

  update public.tickets
     set status = 'refunded', updated_at = now()
   where order_id = p_order_id;

  update public.payments
     set status = 'refunded', updated_at = now()
   where order_id = p_order_id;

  insert into public.refunds (order_id, amount, currency, reason, status)
  values (p_order_id, p_amount, v_order.currency, p_reason, 'succeeded');

  insert into public.ledger_entries (event_id, order_id, entry_type, beneficiary, amount, currency, description)
  values (v_order.event_id, p_order_id, 'refund', 'organizer', -p_amount, v_order.currency, coalesce(p_reason, 'Remboursement'));

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'refund', 'order', p_order_id, jsonb_build_object('amount', p_amount, 'reason', p_reason));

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

grant execute on function public.refund_order(uuid, bigint, text) to authenticated, anon;
