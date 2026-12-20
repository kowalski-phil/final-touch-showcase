-- Final Touch · Mehrere Nutzer (Damen- und Herrenmode, Fragebogen zum Einstieg)
-- Im Supabase SQL-Editor ausführen. Kann gefahrlos mehrfach laufen.

-- ---------- 1. Neue Profilfelder ----------
alter table public.ft_profiles add column if not exists display_name text;
alter table public.ft_profiles add column if not exists gender text;
alter table public.ft_profiles drop constraint if exists ft_profiles_gender_check;
alter table public.ft_profiles add constraint ft_profiles_gender_check check (gender in ('damen', 'herren'));
alter table public.ft_profiles add column if not exists age_group text;
alter table public.ft_profiles add column if not exists style_profile jsonb;          -- Antworten aus dem Fragebogen
alter table public.ft_profiles add column if not exists interview_done boolean not null default false;
alter table public.ft_profiles add column if not exists hip_cm numeric(5,1);           -- Hüftumfang (Damen)

-- ---------- 2. Neue Kategorie „Kleider & Röcke“ ----------
alter table public.ft_items drop constraint if exists ft_items_category_check;
alter table public.ft_items add constraint ft_items_category_check check (category in ('oberteil','hose','kleid','jacke','schuhe','accessoire'));
alter table public.ft_blocklist drop constraint if exists ft_blocklist_category_check;
alter table public.ft_blocklist add constraint ft_blocklist_category_check check (category in ('oberteil','hose','kleid','jacke','schuhe','accessoire'));

-- ---------- 3. Bestehende Profile ----------
-- Schon eingerichtete Profile werden beim nächsten Besuch zum Fragebogen geleitet (interview_done = false).
-- Wer vorher schon Angaben gemacht hat, kann sie hier per update in style_profile übernehmen.

notify pgrst, 'reload schema';
