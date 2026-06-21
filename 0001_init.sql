-- FlyerCraft AI — initial schema
-- Tables: stores (brand kit), products, campaigns, flyers, plus usage metering.
-- Row Level Security ensures each user only sees their own data.

create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
-- PLAN TIER as an enum
-- ─────────────────────────────────────────────────────────────
create type plan_tier as enum ('free', 'pro', 'agency');

-- ─────────────────────────────────────────────────────────────
-- PROFILES — one row per auth user, holds subscription state.
-- Created automatically by a trigger when a user signs up.
-- ─────────────────────────────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan plan_tier not null default 'free',
  stripe_customer_id text,
  stripe_subscription_id text,
  -- usage metering for the Free tier (5 flyers / month)
  flyers_this_period int not null default 0,
  period_started_at timestamptz not null default date_trunc('month', now()),
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- STORES — the "Brand Kit". Agency plan allows many per user.
-- ─────────────────────────────────────────────────────────────
create table stores (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  logo_url text,
  address text,
  phone text,
  whatsapp text,
  website text,
  facebook text,
  instagram text,
  brand_color_primary text default '#3B6D11',
  brand_color_accent text default '#639922',
  branch text,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- PRODUCTS
-- ─────────────────────────────────────────────────────────────
create table products (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references stores(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  image_url text,
  name text not null,
  category text,
  sku text,
  barcode text,
  unit_size text,
  regular_price numeric(12,2),
  promo_price numeric(12,2),
  -- discount_pct is derived; stored generated so it stays in sync
  discount_pct int generated always as (
    case
      when regular_price is null or promo_price is null or regular_price <= 0 then 0
      when promo_price >= regular_price then 0
      else round((1 - promo_price / regular_price) * 100)::int
    end
  ) stored,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- CAMPAIGNS
-- ─────────────────────────────────────────────────────────────
create type campaign_type as enum (
  'weekly','weekend','mega_sale','ramadan','eid',
  'back_to_school','bogo','clearance','custom'
);

create table campaigns (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references stores(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  type campaign_type not null default 'custom',
  title text not null,
  subtitle text,
  start_date date,
  end_date date,
  banner_url text,
  theme_primary text default '#A32D2D',
  theme_accent text default '#E24B4A',
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- FLYERS — a saved generated design (layout + format snapshot).
-- product_ids holds the ordered set rendered onto the flyer.
-- ─────────────────────────────────────────────────────────────
create table flyers (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  title text,
  template_id text default 'fresh',
  format text not null default 'a4',
  product_ids uuid[] not null default '{}',
  -- editor overrides (positions, fonts, colors) as freeform JSON
  layout jsonb not null default '{}',
  download_count int not null default 0,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────────────────────────
create index on stores(owner_id);
create index on products(store_id);
create index on products(owner_id);
create index on campaigns(store_id);
create index on flyers(owner_id);

-- ─────────────────────────────────────────────────────────────
-- AUTO-CREATE profile on signup
-- ─────────────────────────────────────────────────────────────
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- USAGE METERING — atomically check + increment the monthly quota.
-- Rolls the period over when a new month starts. Pro/Agency are
-- unlimited and always pass. Returns true if generation is allowed.
-- ─────────────────────────────────────────────────────────────
create or replace function consume_flyer_quota(p_user uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  p profiles%rowtype;
  free_limit constant int := 5;
begin
  select * into p from profiles where id = p_user for update;
  if not found then
    return false;
  end if;

  -- roll the monthly window over if we've crossed into a new month
  if p.period_started_at < date_trunc('month', now()) then
    update profiles
      set flyers_this_period = 0,
          period_started_at = date_trunc('month', now())
      where id = p_user;
    p.flyers_this_period := 0;
  end if;

  if p.plan <> 'free' then
    return true;  -- unlimited
  end if;

  if p.flyers_this_period >= free_limit then
    return false; -- quota exhausted
  end if;

  update profiles
    set flyers_this_period = flyers_this_period + 1
    where id = p_user;
  return true;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────────────────────────
alter table profiles  enable row level security;
alter table stores    enable row level security;
alter table products  enable row level security;
alter table campaigns enable row level security;
alter table flyers    enable row level security;

create policy "own profile" on profiles
  for select using (auth.uid() = id);
create policy "update own profile" on profiles
  for update using (auth.uid() = id);

create policy "own stores" on stores
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own products" on products
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own campaigns" on campaigns
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own flyers" on flyers
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
