-- HOLOS Shop: allow customers to cancel their own order before packing.
-- Run in Supabase Dashboard > SQL Editor.
-- The existing stock-restoration trigger will restore inventory exactly once.

create or replace function public.cancel_my_shop_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Please sign in to cancel an order.';
  end if;

  update public.shop_orders
     set status = 'cancelled',
         updated_at = now()
   where id = p_order_id
     and user_id = v_user
     and status in ('placed', 'confirmed');

  if not found then
    raise exception 'This order cannot be cancelled. Only placed or confirmed orders can be cancelled by the customer.';
  end if;
end;
$$;

revoke all on function public.cancel_my_shop_order(uuid) from public;
grant execute on function public.cancel_my_shop_order(uuid) to authenticated;
