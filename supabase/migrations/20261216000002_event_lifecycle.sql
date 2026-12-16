-- Event lifecycle: status transition validation and audit history.

create table if not exists public.event_status_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  from_status text,
  to_status text not null check (to_status in ('draft','published','sales_open','sales_closed','ongoing','completed','cancelled')),
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now(),
  metadata jsonb
);

create index if not exists idx_event_status_history_event
  on public.event_status_history (event_id, changed_at desc);

-- Validate transitions at the database level.
create or replace function public.validate_event_status_transition()
returns trigger
language plpgsql
as $$
begin
  if old.status = new.status then
    return new;
  end if;

  if old.status = 'draft' and new.status in ('published', 'cancelled') then
    return new;
  end if;
  if old.status = 'published' and new.status in ('sales_open', 'cancelled') then
    return new;
  end if;
  if old.status = 'sales_open' and new.status in ('sales_closed', 'ongoing', 'cancelled') then
    return new;
  end if;
  if old.status = 'sales_closed' and new.status in ('ongoing', 'cancelled') then
    return new;
  end if;
  if old.status = 'ongoing' and new.status in ('completed', 'cancelled') then
    return new;
  end if;

  raise exception 'Invalid event status transition from % to %', old.status, new.status;
end;
$$;

drop trigger if exists trg_events_validate_status_transition on public.events;
create trigger trg_events_validate_status_transition
  before update of status on public.events
  for each row
  execute function public.validate_event_status_transition();

-- Record status changes.
create or replace function public.log_event_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status then
    insert into public.event_status_history (event_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_events_log_status_change on public.events;
create trigger trg_events_log_status_change
  after update of status on public.events
  for each row
  execute function public.log_event_status_change();
