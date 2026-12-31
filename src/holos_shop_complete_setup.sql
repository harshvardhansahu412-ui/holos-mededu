-- HOLOS MedEdu Shop: complete marketplace setup
-- Run once in Supabase Dashboard > SQL Editor.
-- Assumes public.profiles(id, role) exists and admin role is stored as 'admin'.

create extension if not exists pgcrypto;

create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 150),
  description text,
  category text not null check (category in ('Books & Study Materials','Medical Equipment','Stationery','Digital Products')),
  price numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price >= price),
  image_url text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_products_active_created_idx on public.shop_products(is_active, created_at desc);

create table if not exists public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  status text not null default 'placed' check (status in ('placed','confirmed','packed','shipped','delivered','cancelled')),
  payment_method text not null default 'cod' check (payment_method in ('cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','refunded')),
  shipping_name text not null,
  shipping_phone text not null,
  shipping_address text not null,
  shipping_city text not null,
  shipping_state text not null,
  shipping_pincode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_orders_user_created_idx on public.shop_orders(user_id, created_at desc);

create table if not exists public.shop_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders(id) on delete cascade,
  product_id uuid references public.shop_products(id) on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) generated always as (unit_price * quantity) stored
);
create index if not exists shop_order_items_order_idx on public.shop_order_items(order_id);

alter table public.shop_products enable row level security;
alter table public.shop_orders enable row level security;
alter table public.shop_order_items enable row level security;

drop policy if exists "shop_products_read_active" on public.shop_products;
create policy "shop_products_read_active" on public.shop_products for select to authenticated using (is_active = true or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
drop policy if exists "shop_products_admin_all" on public.shop_products;
create policy "shop_products_admin_all" on public.shop_products for all to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')) with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "shop_orders_owner_or_admin_read" on public.shop_orders;
create policy "shop_orders_owner_or_admin_read" on public.shop_orders for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
drop policy if exists "shop_orders_admin_update" on public.shop_orders;
create policy "shop_orders_admin_update" on public.shop_orders for update to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')) with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "shop_order_items_owner_or_admin_read" on public.shop_order_items;
create policy "shop_order_items_owner_or_admin_read" on public.shop_order_items for select to authenticated using (exists (select 1 from public.shop_orders o where o.id = order_id and (o.user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))));

-- Secure COD checkout: server reads authoritative prices and stock, locks rows,
-- calculates total itself, decrements stock and creates order + items atomically.
create or replace function public.place_shop_order(p_items jsonb, p_shipping jsonb)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'HS-' || upper(substr(replace(v_order_id::text,'-',''),1,10));
  v_total numeric(12,2) := 0;
  v_item jsonb;
  v_product public.shop_products%rowtype;
  v_qty integer;
begin
  if v_user is null then raise exception 'Please sign in before placing an order.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty.'; end if;
  if coalesce(trim(p_shipping->>'name'),'') = '' or coalesce(trim(p_shipping->>'phone'),'') !~ '^[0-9]{10}$' or coalesce(trim(p_shipping->>'address'),'') = '' or coalesce(trim(p_shipping->>'city'),'') = '' or coalesce(trim(p_shipping->>'state'),'') = '' or coalesce(trim(p_shipping->>'pincode'),'') !~ '^[0-9]{6}$' then
    raise exception 'Please provide valid delivery details.';
  end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 99 then raise exception 'Invalid product quantity.'; end if;
    select * into v_product from public.shop_products where id = (v_item->>'product_id')::uuid and is_active = true for update;
    if not found then raise exception 'A product in your cart is no longer available.'; end if;
    if v_product.stock_quantity < v_qty then raise exception 'Insufficient stock for %.', v_product.name; end if;
    v_total := v_total + (v_product.price * v_qty);
  end loop;
  insert into public.shop_orders(id,order_number,user_id,total_amount,shipping_name,shipping_phone,shipping_address,shipping_city,shipping_state,shipping_pincode)
  values(v_order_id,v_order_number,v_user,v_total,trim(p_shipping->>'name'),trim(p_shipping->>'phone'),trim(p_shipping->>'address'),trim(p_shipping->>'city'),trim(p_shipping->>'state'),trim(p_shipping->>'pincode'));
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_product from public.shop_products where id = (v_item->>'product_id')::uuid and is_active = true for update;
    update public.shop_products set stock_quantity = stock_quantity - v_qty, updated_at = now() where id = v_product.id;
    insert into public.shop_order_items(order_id,product_id,product_name,unit_price,quantity)
    values(v_order_id,v_product.id,v_product.name,v_product.price,v_qty);
  end loop;
  return v_order_number;
end;
$$;
revoke all on function public.place_shop_order(jsonb,jsonb) from public;
grant execute on function public.place_shop_order(jsonb,jsonb) to authenticated;

-- No online payment is activated here. COD is the only checkout method until a
-- payment provider is formally configured and verified.
