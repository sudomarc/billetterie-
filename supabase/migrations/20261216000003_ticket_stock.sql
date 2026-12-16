-- Atomic stock helpers for ticket categories.

-- Prevent stock_sold from exceeding stock_total at the database level.
create or replace function public.check_ticket_stock_consistency()
returns trigger
language plpgsql
as $$
begin
  if new.stock_total is not null and new.stock_sold > new.stock_total then
    raise exception 'Stock sold (%) exceeds stock total (%) for category %', new.stock_sold, new.stock_total, new.id;
  end if;
  if new.stock_sold < 0 then
    raise exception 'Stock sold cannot be negative for category %', new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ticket_categories_stock_consistency on public.ticket_categories;
create trigger trg_ticket_categories_stock_consistency
  before insert or update of stock_sold, stock_total on public.ticket_categories
  for each row
  execute function public.check_ticket_stock_consistency();

-- Reserve stock atomically. Returns true when the reservation succeeded.
create or replace function public.reserve_ticket_stock(p_category_id uuid, p_quantity integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
  v_sold integer;
begin
  if p_quantity is null or p_quantity <= 0 then
    return false;
  end if;

  select stock_total, stock_sold
    into v_total, v_sold
  from public.ticket_categories
  where id = p_category_id
  for update;

  if not found then
    return false;
  end if;

  if v_total is not null and (v_sold + p_quantity) > v_total then
    return false;
  end if;

  update public.ticket_categories
     set stock_sold = stock_sold + p_quantity,
         updated_at = now()
   where id = p_category_id;

  return true;
end;
$$;

-- Release previously reserved stock.
create or replace function public.release_ticket_stock(p_category_id uuid, p_quantity integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_quantity is null or p_quantity <= 0 then
    return false;
  end if;

  update public.ticket_categories
     set stock_sold = greatest(0, stock_sold - p_quantity),
         updated_at = now()
   where id = p_category_id;

  return found;
end;
$$;
