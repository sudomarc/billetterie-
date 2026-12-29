-- Review 2026-12-29 (cycle 1) : corrections de sécurité et de correction.
--
-- Constats prouvés sur base éphémère locale (données synthétiques) avant fix :
--   * un utilisateur authentifié pouvait se promouvoir 'owner' (profiles_insert/update) ;
--   * les RPC security definer étaient exécutables par anon sans contrôle
--     d'authentification ni de propriété (confirm_payment_mock, cancel_order,
--     refund_order, validate_ticket_scan, release_ticket_stock, ...) ;
--   * un acheteur pouvait insérer directement une commande à 0 + lignes gratuites
--     puis la confirmer (billets gratuits, stock jamais touché) ;
--   * après confirmation, les réservations restaient 'active' : leur expiration
--     restaurait le stock de billets pourtant valides (survente) ;
--   * create_order acceptait 0 ligne (frais fixes facturés sans billet), une
--     devise arbitraire différente des prix, et tronquait la commission alors
--     que le calcul TypeScript arrondit au plus proche (half-up).
--
-- Cette migration ne modifie aucune donnée existante. Elle suppose les
-- migrations 20261216000000..000006 déjà appliquées.

-- ============================================================
-- 1. Rôle acheteur + verrouillage des profils
-- ============================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('owner', 'associate', 'controller', 'customer'));

-- Un utilisateur ne peut créer que son propre profil 'customer'.
-- Les rôles staff sont créés par le propriétaire.
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert with check (
    (id = auth.uid() and role = 'customer')
    or public.current_user_role() = 'owner'
  );

-- Un utilisateur ne peut pas changer son propre rôle.
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (id = auth.uid() or public.current_user_role() = 'owner')
  with check (
    (id = auth.uid() and role = public.current_user_role())
    or public.current_user_role() = 'owner'
  );

-- ============================================================
-- 2. Visibilité des événements / catégories
-- ============================================================

-- Avant : is_public = true OR tout utilisateur authentifié (brouillons et
-- événements privés visibles par n'importe quel compte).
drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select using (
    (is_public = true and status in ('published', 'sales_open', 'ongoing'))
    or organizer_id = auth.uid()
    or public.current_user_role() = 'owner'
    or public.associate_has('can_manage_events')
  );

drop policy if exists ticket_categories_select on public.ticket_categories;
create policy ticket_categories_select on public.ticket_categories
  for select using (
    exists (
      select 1 from public.events e
      where e.id = ticket_categories.event_id
        and (
          (e.is_public = true and e.status in ('published', 'sales_open', 'ongoing'))
          or e.organizer_id = auth.uid()
          or public.current_user_role() = 'owner'
          or public.associate_has('can_manage_events')
          or public.associate_has('can_manage_tickets')
        )
    )
  );

-- Un associé ne peut pas créer/modifier un événement au nom d'un autre organisateur.
drop policy if exists events_insert on public.events;
create policy events_insert on public.events
  for insert with check (
    public.current_user_role() = 'owner'
    or (public.associate_has('can_manage_events') and organizer_id = auth.uid())
  );

drop policy if exists events_update on public.events;
create policy events_update on public.events
  for update using (
    public.current_user_role() = 'owner'
    or (public.associate_has('can_manage_events') and organizer_id = auth.uid())
  )
  with check (
    public.current_user_role() = 'owner'
    or (public.associate_has('can_manage_events') and organizer_id = auth.uid())
  );

drop policy if exists events_delete on public.events;
create policy events_delete on public.events
  for delete using (
    public.current_user_role() = 'owner'
    or (public.associate_has('can_manage_events') and organizer_id = auth.uid())
  );

-- ============================================================
-- 3. Écritures directes interdites hors RPC / propriétaire
--    (les fonctions security definer contournent la RLS)
-- ============================================================

-- Commandes et lignes : création uniquement via create_order (montants serveur).
drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders
  for insert with check (public.current_user_role() = 'owner');

drop policy if exists order_lines_insert on public.order_lines;
create policy order_lines_insert on public.order_lines
  for insert with check (public.current_user_role() = 'owner');

-- Paiements : 'can_view_finances' est une lecture, pas une écriture.
drop policy if exists payments_modify on public.payments;
create policy payments_insert on public.payments
  for insert with check (public.current_user_role() = 'owner');
create policy payments_update on public.payments
  for update using (public.current_user_role() = 'owner')
  with check (public.current_user_role() = 'owner');
create policy payments_delete on public.payments
  for delete using (public.current_user_role() = 'owner');

-- Accords de commission (frais, parts) : propriétaire uniquement.
drop policy if exists event_commissions_modify on public.event_commissions;
create policy event_commissions_modify on public.event_commissions
  for all using (public.current_user_role() = 'owner')
  with check (public.current_user_role() = 'owner');

-- Billets : le contrôleur passe par validate_ticket_scan, il ne peut pas
-- ressusciter un billet 'used' par un UPDATE direct.
drop policy if exists tickets_modify on public.tickets;
create policy tickets_modify on public.tickets
  for update using (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  )
  with check (
    public.current_user_role() = 'owner'
    or public.associate_has('can_manage_tickets')
  );

-- Ledger : écriture propriétaire / fonctions serveur uniquement.
drop policy if exists ledger_insert on public.ledger_entries;
create policy ledger_insert on public.ledger_entries
  for insert with check (public.current_user_role() = 'owner');

-- Notifications : créées par les fonctions serveur, pas par les clients.
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications
  for insert with check (public.current_user_role() = 'owner');

-- Audit : impossible de forger une entrée au nom d'un autre acteur.
drop policy if exists audit_logs_insert on public.audit_logs;
create policy audit_logs_insert on public.audit_logs
  for insert with check (actor_id = auth.uid());

-- Historique de scans : écrit par validate_ticket_scan uniquement.
drop policy if exists ticket_scans_insert on public.ticket_scans;
revoke select, insert on public.ticket_scans from anon;

-- ============================================================
-- 4. create_order : auth d'abord, idempotence par utilisateur,
--    lignes agrégées, devise serveur, arrondi half-up
-- ============================================================

create or replace function public.create_order(
  p_event_id uuid,
  p_customer_email text,
  p_customer_phone text,
  p_customer_name text,
  p_lines jsonb,
  p_idempotency_key text,
  p_currency text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_order_id uuid;
  v_existing record;
  v_event public.events%rowtype;
  v_comm public.event_commissions%rowtype;
  v_total_qty integer := 0;
  v_subtotal bigint := 0;
  v_commission bigint;
  v_total bigint;
  line record;
  v_cat public.ticket_categories%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) < 16 then
    raise exception 'INVALID_IDEMPOTENCY_KEY';
  end if;
  if p_customer_email is null
     or p_customer_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 20 then
    raise exception 'INVALID_LINES';
  end if;

  -- Sérialise les retries concurrents portant la même clé.
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));

  select id, user_id into v_existing
  from public.orders where idempotency_key = p_idempotency_key;
  if v_existing.id is not null then
    if v_existing.user_id <> v_user_id then
      raise exception 'IDEMPOTENCY_KEY_CONFLICT';
    end if;
    return v_existing.id;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if v_event.id is null then
    raise exception 'EVENT_NOT_FOUND';
  end if;
  if v_event.status not in ('published', 'sales_open') then
    raise exception 'EVENT_NOT_SELLING';
  end if;
  if v_event.end_at <= now() then
    raise exception 'EVENT_ENDED';
  end if;
  if v_event.sales_start_at is not null and now() < v_event.sales_start_at then
    raise exception 'SALES_NOT_STARTED';
  end if;
  if v_event.sales_end_at is not null and now() > v_event.sales_end_at then
    raise exception 'SALES_ENDED';
  end if;

  select * into v_comm from public.event_commissions where event_id = p_event_id;
  if v_comm.event_id is null then
    raise exception 'COMMISSION_NOT_CONFIGURED';
  end if;
  -- La devise vient de la configuration serveur, jamais du client.
  if p_currency is not null and upper(p_currency) <> v_comm.currency then
    raise exception 'CURRENCY_MISMATCH';
  end if;

  -- Lignes agrégées par catégorie (doublons fusionnés avant contrôle stock).
  for line in
    select x.ticket_category_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_lines) as x(ticket_category_id uuid, quantity integer)
    group by x.ticket_category_id
  loop
    if line.ticket_category_id is null or line.quantity is null or line.quantity <= 0 then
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
    if v_cat.currency <> v_comm.currency then
      raise exception 'CURRENCY_MISMATCH';
    end if;
    if v_cat.sales_start_at is not null and now() < v_cat.sales_start_at then
      raise exception 'SALES_NOT_STARTED';
    end if;
    if v_cat.sales_end_at is not null and now() > v_cat.sales_end_at then
      raise exception 'SALES_ENDED';
    end if;
    if line.quantity > coalesce(v_cat.max_per_order, 20) then
      raise exception 'MAX_PER_ORDER_EXCEEDED';
    end if;
    if v_cat.stock_total is not null and (v_cat.stock_sold + line.quantity) > v_cat.stock_total then
      raise exception 'INSUFFICIENT_STOCK';
    end if;

    v_subtotal := v_subtotal + (v_cat.price * line.quantity);
    v_total_qty := v_total_qty + line.quantity;
  end loop;

  if v_total_qty > coalesce(v_event.max_tickets_per_order, 20) then
    raise exception 'MAX_PER_ORDER_EXCEEDED';
  end if;

  -- Commission sur le sous-total billets uniquement, arrondi half-up
  -- (identique au calcul TypeScript), frais fixes une seule fois par commande.
  v_commission := (v_subtotal * v_comm.client_commission_rate_bps + 5000) / 10000;
  v_total := v_subtotal + v_comm.fixed_fees_per_order + v_commission;

  insert into public.orders (
    event_id, user_id, customer_email, customer_phone, customer_name,
    status, subtotal_tickets, fees_fixed, commission_rate_bps, commission_amount,
    total_amount, currency, idempotency_key
  ) values (
    p_event_id, v_user_id, p_customer_email, p_customer_phone, p_customer_name,
    'pending', v_subtotal, v_comm.fixed_fees_per_order,
    v_comm.client_commission_rate_bps, v_commission,
    v_total, v_comm.currency, p_idempotency_key
  ) returning id into v_order_id;

  for line in
    select x.ticket_category_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_lines) as x(ticket_category_id uuid, quantity integer)
    group by x.ticket_category_id
  loop
    select * into v_cat from public.ticket_categories where id = line.ticket_category_id;

    insert into public.order_lines (order_id, ticket_category_id, quantity, unit_price, total_price)
    values (v_order_id, line.ticket_category_id, line.quantity, v_cat.price, v_cat.price * line.quantity);

    update public.ticket_categories
       set stock_sold = stock_sold + line.quantity, updated_at = now()
     where id = line.ticket_category_id;

    insert into public.stock_reservations (order_id, ticket_category_id, quantity, expires_at)
    values (v_order_id, line.ticket_category_id, line.quantity, now() + interval '15 minutes');
  end loop;

  return v_order_id;
end;
$$;

-- ============================================================
-- 5. confirm_payment_mock : propriétaire de la commande uniquement,
--    réservations consommées (plus de restauration de stock après vente)
--    ATTENTION : reste un paiement SIMULÉ. À retirer / verrouiller
--    avant toute mise en production avec de vrais paiements.
-- ============================================================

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
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if v_order.user_id <> auth.uid() and public.current_user_role() <> 'owner' then
    raise exception 'FORBIDDEN';
  end if;

  select id into v_existing_payment from public.payments
  where order_id = p_order_id and status = 'succeeded';
  if v_existing_payment is not null then
    return v_existing_payment;
  end if;

  if v_order.status <> 'pending' then
    raise exception 'ORDER_NOT_PAYABLE';
  end if;
  if not exists (select 1 from public.order_lines where order_id = p_order_id) then
    raise exception 'ORDER_EMPTY';
  end if;
  if exists (
    select 1 from public.stock_reservations
    where order_id = p_order_id and status = 'active' and expires_at < now()
  ) then
    raise exception 'ORDER_EXPIRED';
  end if;

  insert into public.payments (order_id, provider, provider_transaction_id, amount, currency, status, processed_at)
  values (p_order_id, p_provider, 'mock_' || p_order_id::text, v_order.total_amount, v_order.currency, 'succeeded', now())
  returning id into v_payment_id;

  update public.orders
     set status = 'confirmed', confirmed_at = now(), updated_at = now()
   where id = p_order_id;

  -- Les réservations sont consommées : leur expiration ne doit plus
  -- jamais restaurer le stock de billets valides.
  update public.stock_reservations
     set status = 'consumed', updated_at = now()
   where order_id = p_order_id and status = 'active';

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

  select * into v_comm from public.event_commissions where event_id = v_order.event_id;
  if v_comm.event_id is not null then
    -- Première part arrondie half-up, seconde part = reste : la somme des
    -- parts égale toujours le total (identique au calcul TypeScript).
    v_tp_billetterie := (v_order.subtotal_tickets * v_comm.ticket_price_share_billetterie_bps + 5000) / 10000;
    v_tp_organizer := v_order.subtotal_tickets - v_tp_billetterie;
    v_fees_total := v_order.fees_fixed + v_order.commission_amount;
    v_fs_carbone := (v_fees_total * v_comm.fees_share_carbone_bps + 5000) / 10000;
    v_fs_billetterie := v_fees_total - v_fs_carbone;

    insert into public.ledger_entries (event_id, order_id, payment_id, entry_type, beneficiary, amount, currency, description)
    values
      (v_order.event_id, p_order_id, v_payment_id, 'ticket_sale', 'billetterie', v_tp_billetterie, v_order.currency, 'Part billetterie prix billets'),
      (v_order.event_id, p_order_id, v_payment_id, 'ticket_sale', 'organizer', v_tp_organizer, v_order.currency, 'Part organisateur prix billets'),
      (v_order.event_id, p_order_id, v_payment_id, 'fee_collection', 'carbone', v_fs_carbone, v_order.currency, 'Part CARBONE frais/commission'),
      (v_order.event_id, p_order_id, v_payment_id, 'commission_collection', 'billetterie', v_fs_billetterie, v_order.currency, 'Part billetterie frais/commission');
  end if;

  insert into public.notifications (user_id, type, channel, content, status)
  values (v_order.user_id, 'ticket_purchase', 'in_app', 'Paiement confirmé, billets disponibles.', 'pending');

  return v_payment_id;
end;
$$;

-- ============================================================
-- 6. cancel_order : propriétaire de la commande, pending uniquement
-- ============================================================

create or replace function public.cancel_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  r record;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    return false;
  end if;
  if v_order.user_id <> auth.uid()
     and public.current_user_role() <> 'owner'
     and not public.associate_has('can_manage_refunds') then
    raise exception 'FORBIDDEN';
  end if;
  -- Une commande confirmée ne libère jamais son stock via cancel_order.
  if v_order.status <> 'pending' then
    return false;
  end if;

  for r in
    select id, ticket_category_id, quantity
    from public.stock_reservations
    where order_id = p_order_id and status = 'active'
    for update
  loop
    update public.ticket_categories
       set stock_sold = greatest(0, stock_sold - r.quantity), updated_at = now()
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

-- ============================================================
-- 7. release_expired_reservations : annule aussi les commandes pending
--    (tâche serveur uniquement, voir grants en section 10)
-- ============================================================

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
    select sr.id, sr.ticket_category_id, sr.quantity, sr.order_id
    from public.stock_reservations sr
    join public.orders o on o.id = sr.order_id
    where sr.status = 'active' and sr.expires_at < now() and o.status = 'pending'
    for update of sr
  loop
    update public.ticket_categories
       set stock_sold = greatest(0, stock_sold - r.quantity), updated_at = now()
     where id = r.ticket_category_id;
    update public.stock_reservations
       set status = 'expired', updated_at = now()
     where id = r.id;
    update public.orders
       set status = 'cancelled', cancelled_at = now(), updated_at = now()
     where id = r.order_id and status = 'pending';
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ============================================================
-- 8. refund_order : staff autorisé, montant borné, pas de double
--    remboursement, billets/stock seulement si remboursement total
-- ============================================================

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
  v_already_refunded bigint;
  v_is_full boolean;
  r record;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if public.current_user_role() <> 'owner'
     and not public.associate_has('can_manage_refunds') then
    raise exception 'FORBIDDEN';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    return false;
  end if;
  if v_order.status not in ('confirmed', 'partially_refunded') then
    raise exception 'ORDER_NOT_REFUNDABLE';
  end if;

  select coalesce(sum(amount), 0) into v_already_refunded
  from public.refunds
  where order_id = p_order_id and status = 'succeeded';

  if v_already_refunded + p_amount > v_order.total_amount then
    raise exception 'REFUND_EXCEEDS_TOTAL';
  end if;
  v_is_full := (v_already_refunded + p_amount >= v_order.total_amount);

  insert into public.refunds (order_id, amount, currency, reason, status)
  values (p_order_id, p_amount, v_order.currency, p_reason, 'succeeded');

  insert into public.ledger_entries (event_id, order_id, entry_type, beneficiary, amount, currency, description)
  values (v_order.event_id, p_order_id, 'refund', 'organizer', -p_amount, v_order.currency, coalesce(p_reason, 'Remboursement'));

  if v_is_full then
    update public.orders
       set status = 'refunded', updated_at = now()
     where id = p_order_id;
    -- Seuls les billets encore valides sont invalidés (un billet déjà
    -- scanné reste 'used') et le stock correspondant est restauré.
    for r in
      select ticket_category_id, count(*)::integer as qty
      from public.tickets
      where order_id = p_order_id and status = 'valid'
      group by ticket_category_id
    loop
      update public.ticket_categories
         set stock_sold = greatest(0, stock_sold - r.qty), updated_at = now()
       where id = r.ticket_category_id;
    end loop;
    update public.tickets
       set status = 'refunded', updated_at = now()
     where order_id = p_order_id and status = 'valid';
    update public.payments
       set status = 'refunded', updated_at = now()
     where order_id = p_order_id and status = 'succeeded';
    update public.stock_reservations
       set status = 'released', updated_at = now()
     where order_id = p_order_id and status = 'consumed';
  else
    -- Remboursement partiel : billets et stock inchangés.
    update public.orders
       set status = 'partially_refunded', updated_at = now()
     where id = p_order_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'refund', 'order', p_order_id, jsonb_build_object('amount', p_amount, 'reason', p_reason));

  return true;
end;
$$;

-- ============================================================
-- 9. validate_ticket_scan : staff uniquement, scanner = auth.uid()
-- ============================================================

create or replace function public.validate_ticket_scan(
  p_qr_payload text,
  p_scanner_id uuid default null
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
  v_scanner uuid;
begin
  v_scanner := auth.uid();
  if v_scanner is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if public.current_user_role() not in ('owner', 'controller')
     and not public.associate_has('can_manage_tickets') then
    raise exception 'FORBIDDEN';
  end if;
  -- p_scanner_id est ignoré : l'identité vient du jeton, pas du client.

  select * into v_ticket from public.tickets
  where unique_code = p_qr_payload or qr_code_payload = p_qr_payload;
  if v_ticket.id is null then
    insert into public.ticket_scans (ticket_id, scanner_id, result)
    values (null, v_scanner, 'invalid');
    return jsonb_build_object('status', 'invalid', 'scanned_at', now());
  end if;

  select * into v_event from public.events where id = v_ticket.event_id;
  select * into v_category from public.ticket_categories where id = v_ticket.ticket_category_id;

  if v_ticket.status = 'used' then
    v_result := 'already_used';
  elsif v_ticket.status in ('cancelled', 'refunded') then
    v_result := v_ticket.status;
  elsif v_event.start_at is not null and now() < v_event.start_at then
    v_result := 'event_not_started';
  elsif v_event.end_at is not null and now() > v_event.end_at then
    v_result := 'event_ended';
  else
    update public.tickets
       set status = 'used', used_at = now(), scanned_by = v_scanner, updated_at = now()
     where id = v_ticket.id and status = 'valid';
    get diagnostics v_updated = row_count;
    if v_updated = 1 then
      v_result := 'valid';
    else
      v_result := 'already_used';
    end if;
  end if;

  insert into public.ticket_scans (ticket_id, scanner_id, result)
  values (v_ticket.id, v_scanner, v_result);

  return jsonb_build_object(
    'status', v_result,
    'ticket', jsonb_build_object(
      'id', v_ticket.id,
      'event_id', v_ticket.event_id,
      'ticket_category_id', v_ticket.ticket_category_id
    ),
    'event_name', v_event.name,
    'category_name', v_category.name,
    'scanned_at', now()
  );
end;
$$;

-- ============================================================
-- 10. Grants : plus aucun RPC exécutable par anon / public
-- ============================================================

revoke execute on function public.create_order(uuid, text, text, text, jsonb, text, text) from public, anon;
revoke execute on function public.confirm_payment_mock(uuid, text) from public, anon;
revoke execute on function public.cancel_order(uuid) from public, anon;
revoke execute on function public.refund_order(uuid, bigint, text) from public, anon;
revoke execute on function public.validate_ticket_scan(text, uuid) from public, anon;
revoke execute on function public.release_expired_reservations() from public, anon, authenticated;
revoke execute on function public.reserve_ticket_stock(uuid, integer) from public, anon, authenticated;
revoke execute on function public.release_ticket_stock(uuid, integer) from public, anon, authenticated;

grant execute on function public.create_order(uuid, text, text, text, jsonb, text, text) to authenticated;
grant execute on function public.confirm_payment_mock(uuid, text) to authenticated;
grant execute on function public.cancel_order(uuid) to authenticated;
grant execute on function public.refund_order(uuid, bigint, text) to authenticated;
grant execute on function public.validate_ticket_scan(text, uuid) to authenticated;

-- Fonctions d'administration du stock : rôle serveur uniquement.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.release_expired_reservations() to service_role';
    execute 'grant execute on function public.reserve_ticket_stock(uuid, integer) to service_role';
    execute 'grant execute on function public.release_ticket_stock(uuid, integer) to service_role';
  end if;
end;
$$;
