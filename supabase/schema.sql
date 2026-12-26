-- Atelier wardrobe — PostgreSQL / Supabase schema.
-- Mirrors src/lib/domain/models.ts (camelCase there, snake_case here).
-- Run once in the Supabase SQL editor (Dashboard → SQL → New query), then set
-- NEXT_PUBLIC_DATA_BACKEND=supabase. See README → "Supabase".

create extension if not exists "pgcrypto";

-- Profiles extend Supabase auth.users (1:1).
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default 'Me',
  created_at    timestamptz not null default now()
);

create type clothing_category as enum ('tops','bottoms','shoes','outerwear','accessories');
create type garment_fit       as enum ('slim','regular','relaxed','oversized');
create type item_source       as enum ('user','sample-photo','placeholder');
create type outfit_slot       as enum ('outerwear','layer','base','bottom','shoes','accessory');

create table public.clothing_items (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 120),
  category         clothing_category not null,
  subcategory      text not null,
  primary_color    text not null,
  secondary_color  text,
  pattern          text not null default 'solid',
  material         text not null default 'cotton',
  fit              garment_fit not null default 'regular',
  formality        smallint not null check (formality between 1 and 5),
  seasons          text[] not null default '{}',
  occasions        text[] not null default '{}',
  brand            text,
  purchase_price   numeric(10,2) check (purchase_price >= 0),
  purchase_date    date,
  wear_count       integer not null default 0 check (wear_count >= 0),
  notes            text,
  favorite         boolean not null default false,
  unavailable      boolean not null default false,
  image_path       text,                      -- path inside the private "wardrobe" storage bucket
  source           item_source not null default 'user',
  attribute_source text not null default 'manual' check (attribute_source in ('manual','ai')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index clothing_items_user_idx on public.clothing_items (user_id, category);

create table public.outfits (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  name                text not null check (char_length(name) between 1 and 120),
  occasion            text,
  seasons             text[] not null default '{}',
  rating              smallint not null default 0 check (rating between 0 and 5),
  favorite            boolean not null default false,
  compatibility_score smallint check (compatibility_score between 0 and 100),
  score_breakdown     jsonb,
  notes               text,
  source              text not null default 'manual' check (source in ('manual','generated','sample')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index outfits_user_idx on public.outfits (user_id);

create table public.outfit_components (
  id         uuid primary key default gen_random_uuid(),
  outfit_id  uuid not null references public.outfits(id) on delete cascade,
  item_id    uuid not null references public.clothing_items(id) on delete cascade,
  slot       outfit_slot not null,
  position   smallint not null default 0,
  unique (outfit_id, item_id)
);
-- one item per single-occupancy slot
create unique index outfit_components_single_slot on public.outfit_components (outfit_id, slot) where slot <> 'accessory';
create index outfit_components_item_idx on public.outfit_components (item_id);

create table public.wear_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  worn_on    date not null default current_date,
  outfit_id  uuid references public.outfits(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.wear_event_items (
  wear_event_id uuid not null references public.wear_events(id) on delete cascade,
  item_id       uuid not null references public.clothing_items(id) on delete cascade,
  primary key (wear_event_id, item_id)
);
create index wear_events_user_idx on public.wear_events (user_id, worn_on desc);

create table public.wishlist_items (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  title              text not null,
  category           clothing_category not null,
  subcategory        text not null,
  color              text not null,
  fit                garment_fit not null,
  reason             text,
  price_low          numeric(10,2),
  price_high         numeric(10,2),
  priority           text not null default 'medium' check (priority in ('high','medium','low')),
  status             text not null default 'wanted' check (status in ('wanted','purchased')),
  notes              text,
  recommendation_key text,
  created_at         timestamptz not null default now(),
  purchased_at       timestamptz
);

create table public.styling_preferences (
  user_id               uuid primary key references auth.users(id) on delete cascade,
  weights               jsonb not null default '{"color":30,"fit":25,"formality":20,"material":15,"season":10}',
  favorite_colors       text[] not null default '{}',
  avoid_colors          text[] not null default '{}',
  preferred_styles      text[] not null default '{}',
  temperature_unit      char(1) not null default 'F' check (temperature_unit in ('F','C')),
  repeat_window_days    smallint not null default 7,
  include_placeholders  boolean not null default true,
  updated_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------- Row-level security
alter table public.profiles             enable row level security;
alter table public.clothing_items       enable row level security;
alter table public.outfits              enable row level security;
alter table public.outfit_components    enable row level security;
alter table public.wear_events          enable row level security;
alter table public.wear_event_items     enable row level security;
alter table public.wishlist_items       enable row level security;
alter table public.styling_preferences  enable row level security;

create policy "own profile"     on public.profiles            for all using (id = auth.uid())      with check (id = auth.uid());
create policy "own items"       on public.clothing_items      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own outfits"     on public.outfits             for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own wear"        on public.wear_events         for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own wishlist"    on public.wishlist_items      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own preferences" on public.styling_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Child tables: allowed only when both the parent and the referenced item belong to the caller.
create policy "own outfit components" on public.outfit_components for all
  using (exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = auth.uid()))
  with check (
    exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = auth.uid())
    and exists (select 1 from public.clothing_items i where i.id = item_id and i.user_id = auth.uid())
  );
create policy "own wear items" on public.wear_event_items for all
  using (exists (select 1 from public.wear_events w where w.id = wear_event_id and w.user_id = auth.uid()))
  with check (
    exists (select 1 from public.wear_events w where w.id = wear_event_id and w.user_id = auth.uid())
    and exists (select 1 from public.clothing_items i where i.id = item_id and i.user_id = auth.uid())
  );

-- ---------------------------------------------------------------- Storage
-- Private bucket; objects stored under "<user_id>/<file>.jpg".
insert into storage.buckets (id, name, public) values ('wardrobe', 'wardrobe', false) on conflict do nothing;
create policy "own photos read"   on storage.objects for select using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos write"  on storage.objects for insert with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos update" on storage.objects for update using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos delete" on storage.objects for delete using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- Functions
-- Atomic wear-count change for the caller's own items (used when logging / undoing wears).
create or replace function public.adjust_wear_count(item_ids uuid[], delta int)
returns void
language sql
security invoker
set search_path = public
as $$
  update public.clothing_items
     set wear_count = greatest(0, wear_count + delta), updated_at = now()
   where id = any(item_ids) and user_id = auth.uid();
$$;
grant execute on function public.adjust_wear_count(uuid[], int) to authenticated;

-- ---------------------------------------------------------------- Grants
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.clothing_items, public.outfits, public.outfit_components,
  public.wear_events, public.wear_event_items, public.wishlist_items, public.styling_preferences
  to authenticated;

revoke execute on function public.adjust_wear_count(uuid[], int) from public, anon;
grant execute on function public.adjust_wear_count(uuid[], int) to authenticated;
