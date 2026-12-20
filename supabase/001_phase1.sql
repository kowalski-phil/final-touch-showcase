-- Final Touch – Datenbank-Schema, Bauphase ①
-- Einmalig im Supabase SQL-Editor ausführen (oder per psql).
-- Alle Tabellen sind per Row Level Security geschützt:
--   1. Jeder sieht nur seine eigenen Zeilen (user_id = auth.uid()).
--   2. Zugriff nur nach bestandener 2FA (aal2).

-- Tabellen liegen im Schema public mit Präfix ft_ (keine PostgREST-Konfiguration nötig).

-- ---------- Profil ----------
create table if not exists public.ft_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  onboarding_done boolean not null default false,
  -- Budget & Rhythmus
  budget_monthly_eur numeric(8,2) not null default 200,
  delivery_day smallint not null default 1 check (delivery_day between 1 and 28),
  -- Körpermaße in cm
  height_cm numeric(5,1),
  chest_cm numeric(5,1),
  waist_cm numeric(5,1),
  inseam_cm numeric(5,1),
  collar_cm numeric(5,1),
  arm_cm numeric(5,1),
  foot_cm numeric(5,1),
  -- bekannte Größen als Rückfall
  size_top text,
  size_pants text,
  size_shoe text,
  -- Stil
  favorite_brands text[] not null default '{}',
  style_notes text,
  -- Geschmacksprofil (von der KI gepflegt)
  taste_profile_text text,
  taste_profile_json jsonb,
  taste_profile_updated_at timestamptz,
  taste_profile_swipe_count integer not null default 0
);

-- ---------- Artikel (gefundene Produkte) ----------
create table if not exists public.ft_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  category text not null check (category in ('oberteil','hose','jacke','schuhe','accessoire')),
  name text not null,
  brand text,
  shop text,
  url text not null,
  image_url text,
  price_eur numeric(8,2),
  material text,
  ships_from text,
  why text,
  style_tag text,               -- z. B. 'smart-casual', 'klassisch', 'komfortzone-test'
  source text not null default 'swipe' check (source in ('swipe','lieferung','anfrage')),
  search_query text,
  model text,
  unique (user_id, url)
);
create index if not exists ft_items_user_source_idx on public.ft_items (user_id, source, created_at desc);

-- ---------- Swipes ----------
create table if not exists public.ft_swipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.ft_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  verdict text not null check (verdict in ('dislike','like','love')),
  reasons text[] not null default '{}',
  comment text,
  unique (user_id, item_id)
);
create index if not exists ft_swipes_user_idx on public.ft_swipes (user_id, created_at desc);

-- ---------- KI-Kosten (für Kostenlimit) ----------
create table if not exists public.ft_ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  purpose text not null,        -- 'swipe-stapel', 'profil', ...
  model text,
  cost_usd numeric(10,5) not null default 0,
  detail jsonb
);
create index if not exists ft_ai_usage_user_idx on public.ft_ai_usage (user_id, created_at desc);

-- ---------- Rechte & Row Level Security ----------
grant select, insert, update, delete on public.ft_profiles, public.ft_items, public.ft_swipes, public.ft_ai_usage to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ft_profiles','ft_items','ft_swipes','ft_ai_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists require_2fa on public.%I', t);
    execute format($p$create policy require_2fa on public.%I as restrictive for all to authenticated using ((auth.jwt() ->> 'aal') = 'aal2') with check ((auth.jwt() ->> 'aal') = 'aal2')$p$, t);
  end loop;
end $$;

-- updated_at automatisch pflegen
create or replace function public.ft_touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists ft_profiles_touch on public.ft_profiles;
create trigger ft_profiles_touch before update on public.ft_profiles
  for each row execute function public.ft_touch_updated_at();
