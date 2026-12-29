-- Régression sécurité / argent — review 2026-12-29.
-- À exécuter sur une base ÉPHÉMÈRE fraîche après toutes les migrations,
-- en superutilisateur (CI Postgres) : psql -v ON_ERROR_STOP=1 -f ce fichier.
-- Données 100 % synthétiques. Ne jamais lancer sur staging/production.
-- auth.uid() y lit request.jwt.claim.sub (bootstrap migration 000001).

\set ON_ERROR_STOP on

-- Privilèges par défaut type Supabase (absents sur Postgres nu).
grant usage on schema public, auth to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

-- Seed synthétique
insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333'),
  ('44444444-4444-4444-8444-444444444444');
insert into public.profiles (id, role) values
  ('11111111-1111-4111-8111-111111111111', 'owner'),
  ('22222222-2222-4222-8222-222222222222', 'customer'),
  ('33333333-3333-4333-8333-333333333333', 'customer'),
  ('44444444-4444-4444-8444-444444444444', 'controller');
insert into public.events (id, organizer_id, name, category, start_at, end_at, status, is_public)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
        'Concert test', 'concert', now() - interval '1 hour', now() + interval '2 hours',
        'sales_open', true);
insert into public.ticket_categories (id, event_id, name, type, price, currency, stock_total)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'Standard', 'paid', 1999, 'XOF', 2),
       ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'VIP', 'paid', 5000, 'XOF', 3);
update public.event_commissions
   set client_commission_rate_bps = 500, fixed_fees_per_order = 1000
 where event_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Helper d'assertion : échoue bruyamment.
create or replace function pg_temp.assert(cond boolean, label text)
returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', label; end if;
  raise notice 'ok - %', label;
end $$;

-- ============ Acheteur (2222) ============
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);

-- Devise client différente de la configuration serveur : rejetée.
do $$ begin
  perform public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.invalid', null, null,
    '[{"ticket_category_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","quantity":1}]'::jsonb,
    'regression-key-0001', 'EUR');
  raise exception 'ASSERT FAILED: devise EUR acceptée';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - devise mismatched rejetée (%)', sqlerrm;
end $$;

-- Commande 2 billets : frais fixes 1000 une seule fois, commission half-up 200.
select public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.invalid', null, null,
  '[{"ticket_category_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","quantity":2}]'::jsonb,
  'regression-key-0002', 'XOF') as order1 \gset
select pg_temp.assert(
  (select subtotal_tickets = 3998 and fees_fixed = 1000 and commission_amount = 200
          and total_amount = 5198 and currency = 'XOF'
   from public.orders where id = :'order1'),
  'frais fixes une fois + commission half-up');

-- Retry même clé : même commande, pas de double réservation.
select pg_temp.assert(
  public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.invalid', null, null,
    '[{"ticket_category_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","quantity":2}]'::jsonb,
    'regression-key-0002', 'XOF') = :'order1',
  'idempotence retry');

-- Lignes vides : rejetées (pas de frais sans billet).
do $$ begin
  perform public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.invalid', null, null,
    '[]'::jsonb, 'regression-key-0003', 'XOF');
  raise exception 'ASSERT FAILED: commande vide acceptée';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - commande vide rejetée';
end $$;

-- Lignes dupliquées agrégées avant contrôle stock (2+2 > stock 3).
do $$ begin
  perform public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.invalid', null, null,
    '[{"ticket_category_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","quantity":2},
      {"ticket_category_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","quantity":2}]'::jsonb,
    'regression-key-0004', 'XOF');
  raise exception 'ASSERT FAILED: survente par lignes dupliquées';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - lignes dupliquées agrégées, stock respecté';
end $$;

-- Auto-promotion owner impossible.
do $$ begin
  update public.profiles set role = 'owner'
   where id = '22222222-2222-4222-8222-222222222222';
  raise exception 'ASSERT FAILED: auto-promotion owner';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - auto-promotion rejetée';
end $$;

-- Insertion directe d'une commande gratuite impossible.
do $$ begin
  insert into public.orders (event_id, user_id, customer_email, subtotal_tickets, fees_fixed,
    commission_rate_bps, commission_amount, total_amount, currency, idempotency_key)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222',
    'a@test.invalid', 0, 0, 0, 0, 0, 'XOF', 'regression-key-fake');
  raise exception 'ASSERT FAILED: commande directe gratuite';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - insertion directe commande rejetée';
end $$;

reset role;

-- ============ Attaquant (3333) : commande d'autrui intouchable ============
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
do $$ declare v_order uuid;
begin
  select id into v_order from public.orders where idempotency_key = 'regression-key-0002';
  -- Note : la RLS peut masquer la commande ; on teste aussi via la clé.
  begin
    perform public.confirm_payment_mock(v_order, 'orange_money');
    raise exception 'ASSERT FAILED: confirmation commande autrui';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    raise notice 'ok - confirm autrui rejeté (%)', sqlerrm;
  end;
  begin
    perform public.create_order('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'b@test.invalid', null, null,
      '[{"ticket_category_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","quantity":1}]'::jsonb,
      'regression-key-0002', 'XOF');
    raise exception 'ASSERT FAILED: réutilisation clé idempotence autrui';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    raise notice 'ok - clé idempotence autrui rejetée';
  end;
  begin
    perform public.refund_order(v_order, 100, 'x');
    raise exception 'ASSERT FAILED: refund par non-staff';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    raise notice 'ok - refund non-staff rejeté';
  end;
end $$;
reset role;

-- ============ Anon : aucun RPC ============
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  perform public.confirm_payment_mock('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'orange_money');
  raise exception 'ASSERT FAILED: anon confirm_payment_mock';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - anon sans RPC paiement';
end $$;
do $$ begin
  perform public.release_ticket_stock('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1);
  raise exception 'ASSERT FAILED: anon release_ticket_stock';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - anon sans RPC stock';
end $$;
reset role;

-- ============ Acheteur confirme (sandbox), stock consommé ============
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select public.confirm_payment_mock(:'order1', 'orange_money') is not null as paid \gset
select pg_temp.assert(:'paid'::boolean, 'confirmation sandbox propriétaire');
reset role;
select pg_temp.assert((select count(*) = 2 from public.tickets where order_id = :'order1'),
  '2 billets émis');
select pg_temp.assert(
  (select bool_and(status = 'consumed') from public.stock_reservations where order_id = :'order1'),
  'réservations consommées');
-- Expiration forcée : le stock des billets valides ne doit pas revenir.
update public.stock_reservations set expires_at = now() - interval '1 minute'
 where order_id = :'order1';
select pg_temp.assert(public.release_expired_reservations() = 0, 'aucune réservation confirmée libérée');
select pg_temp.assert(
  (select stock_sold = 2 from public.ticket_categories
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'stock vendu intact après expiration');

-- ============ Scan : contrôleur oui, acheteur non, usage unique ============
select unique_code as code1 from public.tickets where order_id = :'order1' limit 1 \gset
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
do $$ begin
  perform public.validate_ticket_scan('code-quelconque', null);
  raise exception 'ASSERT FAILED: scan par acheteur';
exception when others then
  if sqlerrm like 'ASSERT FAILED%' then raise; end if;
  raise notice 'ok - scan acheteur rejeté';
end $$;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', false);
do $$ declare v jsonb;
begin
  v := public.validate_ticket_scan(:'code1', '11111111-1111-4111-8111-111111111111');
  perform pg_temp.assert(v->>'status' = 'valid',
    'scan contrôleur valide, statut=' || coalesce(v->>'status', 'null'));
end $$;
select pg_temp.assert(
  (select scanned_by = '44444444-4444-4444-8444-444444444444'
   from public.tickets where unique_code = :'code1'),
  'scanned_by = contrôleur authentifié, pas le paramètre client');
select pg_temp.assert(
  public.validate_ticket_scan(:'code1', null)->>'status' = 'already_used',
  'second scan already_used');
reset role;

-- ============ Remboursements bornés (owner) ============
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
do $$ declare v_order uuid;
begin
  select id into v_order from public.orders where idempotency_key = 'regression-key-0002';
  begin
    perform public.refund_order(v_order, 999999, 'trop');
    raise exception 'ASSERT FAILED: refund > total';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    raise notice 'ok - refund > total rejeté';
  end;
  perform public.refund_order(v_order, 1000, 'partiel');
  raise notice 'ok - refund partiel accepté';
end $$;
reset role;
select pg_temp.assert(
  (select status = 'partially_refunded' from public.orders where id = :'order1'),
  'statut partially_refunded');
select pg_temp.assert(
  (select count(*) = 1 from public.tickets where order_id = :'order1' and status = 'valid'),
  'refund partiel : billet restant toujours valide');
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
select public.refund_order(:'order1', 4198, 'solde') as refunded \gset
do $$ declare v_order uuid;
begin
  select id into v_order from public.orders where idempotency_key = 'regression-key-0002';
  begin
    perform public.refund_order(v_order, 1, 'double');
    raise exception 'ASSERT FAILED: double remboursement';
  exception when others then
    if sqlerrm like 'ASSERT FAILED%' then raise; end if;
    raise notice 'ok - double remboursement rejeté';
  end;
end $$;
reset role;
select pg_temp.assert((select status = 'refunded' from public.orders where id = :'order1'),
  'statut refunded après solde');
select pg_temp.assert(
  (select stock_sold = 1 from public.ticket_categories
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'stock restauré du seul billet valide (le billet scanné reste vendu)');

select 'SECURITY REGRESSION OK' as result;
