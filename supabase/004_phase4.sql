-- Final Touch – Bauphase ④: Spontananfrage
-- Einmalig im Supabase SQL-Editor ausführen (nach 003_phase3.sql). Mehrfach ausführen ist ungefährlich.
-- Eine Spontananfrage wird wie eine kleine Lieferung gespeichert (gleiche Tabellen, Art = 'anfrage').

alter table public.ft_deliveries add column if not exists kind text not null default 'monat';
alter table public.ft_deliveries drop constraint if exists ft_deliveries_kind_check;
alter table public.ft_deliveries add constraint ft_deliveries_kind_check check (kind in ('monat', 'anfrage'));
alter table public.ft_deliveries add column if not exists query text;          -- Wortlaut der Anfrage
alter table public.ft_deliveries add column if not exists request jsonb;       -- { kategorie, max_preis }

create index if not exists ft_deliveries_kind_idx on public.ft_deliveries (user_id, kind, created_at desc);
