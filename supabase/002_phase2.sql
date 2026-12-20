-- Final Touch – Bauphase ②: monatliche Auswahl
-- Einmalig im Supabase SQL-Editor ausführen (nach 001_phase1.sql). Mehrfach ausführen ist ungefährlich.

-- ---------- Lieferungen ----------
create table if not exists public.ft_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  period text not null,                       -- z. B. '2026-12'
  status text not null default 'generating' check (status in ('generating','ready','failed')),
  step text,                                  -- Fortschritt für die Anzeige
  budget_eur numeric(8,2),
  total_eur numeric(8,2),
  intro text,
  outfits jsonb,                              -- [{ titel, beschreibung }]
  error text,
  cost_usd numeric(10,5) not null default 0
);
create index if not exists ft_deliveries_user_idx on public.ft_deliveries (user_id, created_at desc);

-- ---------- Teile einer Lieferung ----------
-- Verknüpft Lieferung und Artikel (ein Produkt existiert pro Nutzer nur einmal in ft_items).
create table if not exists public.ft_delivery_items (
  delivery_id uuid not null references public.ft_deliveries (id) on delete cascade,
  item_id uuid not null references public.ft_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position smallint not null default 0,
  outfit_index smallint,
  why text,
  pairs_with text,
  size_tip text,
  primary key (delivery_id, item_id)
);

-- ---------- Rechte & Row Level Security ----------
grant select, insert, update, delete on public.ft_deliveries, public.ft_delivery_items to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ft_deliveries','ft_delivery_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists require_2fa on public.%I', t);
    execute format($p$create policy require_2fa on public.%I as restrictive for all to authenticated using ((auth.jwt() ->> 'aal') = 'aal2') with check ((auth.jwt() ->> 'aal') = 'aal2')$p$, t);
  end loop;
end $$;
