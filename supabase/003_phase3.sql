-- Final Touch – Bauphase ③: Gekauft, Wasch-Feedback, Sperrliste
-- Einmalig im Supabase SQL-Editor ausführen (nach 002_phase2.sql). Mehrfach ausführen ist ungefährlich.

-- ---------- Käufe ----------
create table if not exists public.ft_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.ft_items (id) on delete cascade,
  delivery_id uuid references public.ft_deliveries (id) on delete set null,
  created_at timestamptz not null default now(),
  purchased_on date not null default current_date,
  size text,
  price_paid numeric(8,2),
  wash_due_on date not null default (current_date + 25),   -- Nachfrage nach ca. 3–4 Wochen
  feedback_at timestamptz,
  rating text check (rating in ('gut','ok','schlecht')),
  issues text[] not null default '{}',
  comment text,
  unique (user_id, item_id)
);
create index if not exists ft_purchases_due_idx on public.ft_purchases (user_id, wash_due_on) where feedback_at is null;

-- ---------- Sperrliste: Marke × Kategorie ----------
create table if not exists public.ft_blocklist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  brand text not null,
  category text not null check (category in ('oberteil','hose','jacke','schuhe','accessoire')),
  reason text,
  purchase_id uuid references public.ft_purchases (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists ft_blocklist_uniq on public.ft_blocklist (user_id, lower(brand), category);

-- ---------- Rechte & Row Level Security ----------
grant select, insert, update, delete on public.ft_purchases, public.ft_blocklist to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ft_purchases','ft_blocklist'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists require_2fa on public.%I', t);
    execute format($p$create policy require_2fa on public.%I as restrictive for all to authenticated using ((auth.jwt() ->> 'aal') = 'aal2') with check ((auth.jwt() ->> 'aal') = 'aal2')$p$, t);
  end loop;
end $$;
