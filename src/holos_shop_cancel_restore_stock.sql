-- HOLOS Shop: restore inventory exactly once when an order is cancelled.
-- Run in Supabase Dashboard > SQL Editor.
-- Existing orders and stock are not changed; this handles future cancellations.

create or replace function public.holos_shop_restore_stock_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- A cancelled order is final, preventing duplicate restoration.
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Create a new order instead.';
  end if;

  -- Restore quantities only on the first transition to cancelled.
  if old.status is distinct from 'cancelled'
     and new.status = 'cancelled' then
    update public.shop_products p
       set stock_quantity = p.stock_quantity + i.quantity,
           updated_at = now()
      from public.shop_order_items i
     where i.order_id = new.id
       and i.product_id = p.id;
  end if;

  return new;
end;
$$;

drop trigger if exists holos_shop_restore_stock_after_cancel
on public.shop_orders;

create trigger holos_shop_restore_stock_after_cancel
before update of status on public.shop_orders
for each row
when (old.status is distinct from new.status)
execute function public.holos_shop_restore_stock_on_cancel();

-- After cancelling a test order, verify with:
-- select name, stock_quantity from public.shop_products
-- where name = 'Anatomy Practical Record';
